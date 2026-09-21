// Pieza lista del copiloto, en formato documento: plan en una línea, guion
// por bloques (lo que dices en grande, qué mostrar en pequeño), copy,
// hashtags, cuándo publicar y fuentes. Acciones en una fila discreta.
import { useEffect, useRef, useState } from "react";
import { Copy, ChevronDown, Pencil, CalendarPlus, Sparkles, Check, X, Loader2 } from "lucide-react";

export const spokenText = (st) => (st.script?.sections || []).map((s) => s.spokenText).join("\n\n");
export const escaletaText = (st) =>
  (st.script?.sections || [])
    .map((s) => [`${s.label} (${s.startSecond}–${s.endSecond} s)`, s.spokenText, `Mostrar: ${s.visualDirection}`, s.onScreenText ? `En pantalla: ${s.onScreenText}` : ""].filter(Boolean).join("\n"))
    .join("\n\n");
export const fullPublication = (st) =>
  [
    st.script?.title || "",
    escaletaText(st),
    st.caption?.text ? `Copy:\n${st.caption.text}` : "",
    st.caption?.hashtags?.length ? st.caption.hashtags.join(" ") : "",
    st.publishing ? `Publicar: ${st.publishing.recommendedAt}` : "",
  ].filter(Boolean).join("\n\n");
const words = (t) => (t.trim().match(/\S+/g) || []).length;

function CopyMenu({ st, onCopied }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const copy = async (text, label) => {
    try { await navigator.clipboard.writeText(text); onCopied(`${label} · ${words(text)} palabras`); } catch { onCopied("No se pudo copiar"); }
    setOpen(false);
  };
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900">
        <Copy size={13} /> Copiar <ChevronDown size={12} />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-30 mb-1 w-56 rounded-lg border border-slate-200 bg-white p-1 text-xs shadow-lg">
          {[["Solo lo que dices", () => copy(spokenText(st), "Texto hablado copiado")], ["Guion con indicaciones", () => copy(escaletaText(st), "Guion copiado")], ["Todo (guion, copy y hashtags)", () => copy(fullPublication(st), "Publicación copiada")]].map(([l, fn]) => (
            <button key={l} onClick={fn} className="block w-full rounded px-2.5 py-2 text-left text-slate-700 hover:bg-slate-50">{l}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function StructuredAnswer({ st, messageId, onSave, onSchedule, onAsk, onCopied, scheduled }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(st);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (!editing) setDraft(st); }, [st, editing]);

  const cur = editing ? draft : st;
  const sections = cur.script?.sections || [];
  const setSection = (i, k, v) => setDraft((d) => ({ ...d, script: { ...d.script, sections: d.script.sections.map((x, j) => (j === i ? { ...x, [k]: v } : x)) } }));
  const save = async () => {
    setSaving(true);
    try { await onSave(messageId, { script: draft.script, caption: draft.caption }); setEditing(false); onCopied("Cambios guardados"); }
    catch (e) { onCopied(e.message); }
    finally { setSaving(false); }
  };
  const area = (value, onChange, rows = 2, cls = "text-sm") => (
    <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} className={`mt-1 w-full resize-y rounded-md border border-slate-300 px-2 py-1.5 ${cls} text-slate-800 focus:border-ambar focus:outline-none`} />
  );

  const plan = cur.plan;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
      {cur.script?.title && <h3 className="text-lg font-extrabold leading-snug text-slate-900">{cur.script.title}</h3>}
      {plan && (
        <p className="mt-1 text-xs text-slate-500">
          {plan.format} · {plan.durationSeconds} s · Objetivo: {plan.objective.toLowerCase()} · Tono: {plan.tone.toLowerCase()}
        </p>
      )}
      {plan?.rationale?.length > 0 && (
        <p className="mt-3 border-l-2 border-ambar pl-3 text-sm leading-relaxed text-slate-600"><strong className="text-slate-800">Por qué este plan: </strong>{plan.rationale.join(" ")}</p>
      )}

      {/* Guion */}
      <div className="mt-4 space-y-4">
        {sections.map((s, i) => (
          <div key={s.id + i} className="border-l-2 border-ambar/60 pl-3">
            <p className="text-sm font-extrabold text-slate-900">
              {s.label} <span className="font-normal text-slate-400">· {s.startSecond}–{s.endSecond} s</span>
            </p>
            {editing ? area(s.spokenText, (v) => setSection(i, "spokenText", v), 3, "text-[15px]") : <p className="mt-1 text-[15px] leading-relaxed text-slate-800">{s.spokenText}</p>}
            {editing ? (
              <>
                <label className="mt-1 block text-[11px] text-slate-500">Mostrar{area(s.visualDirection, (v) => setSection(i, "visualDirection", v), 1, "text-xs")}</label>
                <label className="mt-1 block text-[11px] text-slate-500">En pantalla{area(s.onScreenText, (v) => setSection(i, "onScreenText", v), 1, "text-xs")}</label>
              </>
            ) : (
              <>
                <p className="mt-1 text-xs text-slate-500">
                  <strong className="font-semibold text-slate-600">Mostrar:</strong> {s.visualDirection}
                  {s.onScreenText ? <> · <strong className="font-semibold text-slate-600">En pantalla:</strong> “{s.onScreenText}”</> : null}
                </p>
                {s.why && <p className="mt-1 text-xs italic text-slate-500">Por qué funciona: {s.why}</p>}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Copy */}
      {cur.caption && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-sm font-extrabold text-slate-900">Texto para la publicación</p>
          {editing
            ? area(draft.caption.text, (v) => setDraft((d) => ({ ...d, caption: { ...d.caption, text: v } })), 4)
            : <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{cur.caption.text}</p>}
          {cur.caption.hashtags?.length > 0 && <p className="mt-2 text-xs text-blue-700">{cur.caption.hashtags.join(" ")}</p>}
        </div>
      )}

      {/* Publicación */}
      {cur.publishing && (
        <p className="mt-4 text-sm text-slate-700"><strong className="text-slate-900">Publicar:</strong> {cur.publishing.recommendedAt}. <span className="text-slate-500">{cur.publishing.reason}</span></p>
      )}

      {/* Fuentes */}
      {cur.sources?.some((s) => s.url) && (
        <p className="mt-3 text-xs text-slate-500">
          <strong className="text-slate-600">Fuentes:</strong>{" "}
          {cur.sources.filter((s) => s.url).map((s, i) => <span key={s.url}>{i ? " · " : ""}<a href={s.url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">{s.label}</a></span>)}
        </p>
      )}

      {/* Acciones */}
      <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3 no-print">
        {editing ? (
          <>
            <button onClick={save} disabled={saving} className="flex items-center gap-1 rounded-md bg-carbon px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60">{saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Guardar</button>
            <button onClick={() => { setEditing(false); setDraft(st); }} className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"><X size={13} /> Cancelar</button>
          </>
        ) : (
          <>
            <CopyMenu st={cur} onCopied={onCopied} />
            <button onClick={() => setEditing(true)} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"><Pencil size={13} /> Editar</button>
            <button onClick={() => onAsk("Crea otra versión distinta de este guion: cambia el gancho y el ángulo, mantén formato y duración.")} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"><Sparkles size={13} /> Otra versión</button>
            {scheduled ? (
              <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-sana"><Check size={14} /> En el Planificador</span>
            ) : (
              <button onClick={() => onSchedule(messageId, cur)} className="ml-auto flex items-center gap-1.5 rounded-md bg-ambar px-3 py-1.5 text-xs font-extrabold text-carbon hover:brightness-95"><CalendarPlus size={13} /> Añadir al Planificador</button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
