// Respuesta del copiloto con una pieza lista: plan del video, guion por
// bloques (lo que dices / qué mostrar / texto en pantalla), copy,
// publicación, fuentes y siguiente paso. Se puede copiar de varias formas,
// editar por partes y llevar al Planificador con confirmación.
import { useEffect, useRef, useState } from "react";
import { Target, Clock, BarChart3, MessageSquareText, Copy, ChevronDown, ChevronUp, Pencil, MoreHorizontal, FileText, ListOrdered, Layers, Download, Calendar, CheckCircle2, Flag, CalendarPlus, Sparkles, Info, Globe, Brain, FlaskConical, Users, Check, X, Loader2, Save } from "lucide-react";

const SOURCE_ICON = { diagnostic: Brain, formula: FlaskConical, audience: Users, planner: Calendar, account: BarChart3, web: Globe };

// ---- Textos derivados (lo que copia cada opción) ----
export const spokenText = (st) => (st.script?.sections || []).map((s) => s.spokenText).join("\n\n");
export const escaletaText = (st) =>
  (st.script?.sections || [])
    .map((s) => [`${s.startSecond}–${s.endSecond} s · ${s.label.toUpperCase()}`, `Lo que dices: ${s.spokenText}`, `Qué mostrar: ${s.visualDirection}`, s.onScreenText ? `En pantalla: ${s.onScreenText}` : ""].filter(Boolean).join("\n"))
    .join("\n\n");
export const fullPublication = (st) =>
  [
    st.script?.title ? `# ${st.script.title}` : "",
    st.plan ? `Objetivo: ${st.plan.objective} · Formato: ${st.plan.format} · Duración: ${st.plan.durationSeconds} s · Tono: ${st.plan.tone}` : "",
    "GUION\n" + escaletaText(st),
    st.caption?.text ? `COPY\n${st.caption.text}` : "",
    st.caption?.hashtags?.length ? `HASHTAGS\n${st.caption.hashtags.join(" ")}` : "",
    st.publishing ? `PUBLICACIÓN\n${st.publishing.format} · ${st.publishing.recommendedAt}\n${st.publishing.reason}` : "",
  ].filter(Boolean).join("\n\n");
const words = (t) => (t.trim().match(/\S+/g) || []).length;

function useClickAway(ref, onAway) {
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onAway(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, onAway]);
}

function CopyMenu({ st, onCopied }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickAway(ref, () => setOpen(false));
  const copy = async (text, label) => {
    try { await navigator.clipboard.writeText(text); onCopied(`${label} · ${words(text)} palabras`); } catch { onCopied("No se pudo copiar"); }
    setOpen(false);
  };
  const download = () => {
    const blob = new Blob([fullPublication(st)], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(st.script?.title || "guion").replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
    setOpen(false);
    onCopied("Documento descargado");
  };
  const Item = ({ icon: I, title, sub, badge, onClick }) => (
    <button onClick={onClick} className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50">
      <I size={18} className="mt-0.5 shrink-0 text-slate-600" />
      <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-sm font-bold text-slate-900">{title}{badge && <span className="rounded bg-sana/10 px-1.5 text-[10px] font-bold text-sana">{badge}</span>}</span><span className="block text-[11px] text-slate-500">{sub}</span></span>
    </button>
  );
  return (
    <div ref={ref} className="relative">
      <div className="flex overflow-hidden rounded-lg border border-slate-300">
        <button onClick={() => copy(spokenText(st), "Texto hablado copiado")} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"><Copy size={13} /> Copiar texto</button>
        <button onClick={() => setOpen((v) => !v)} className="border-l border-slate-300 px-2 text-slate-600 hover:bg-slate-50"><ChevronDown size={14} /></button>
      </div>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-80 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl">
          <Item icon={FileText} title="Copiar solo texto hablado" sub="Sin tiempos ni indicaciones visuales" badge="Recomendado" onClick={() => copy(spokenText(st), "Texto hablado copiado")} />
          <Item icon={ListOrdered} title="Copiar guion con escaleta" sub="Incluye tiempos, visuales y texto en pantalla" onClick={() => copy(escaletaText(st), "Escaleta copiada")} />
          <Item icon={Layers} title="Copiar publicación completa" sub="Guion + copy + hashtags + horario" onClick={() => copy(fullPublication(st), "Publicación copiada")} />
          <div className="my-1 h-px bg-slate-100" />
          <Item icon={Download} title="Descargar como documento" sub="Archivo de texto editable" onClick={download} />
        </div>
      )}
    </div>
  );
}

function SectionRow({ s, i, editing, onChange, onCopied }) {
  const [open, setOpen] = useState(false);
  const first = i === 0;
  const field = (k, rows = 2) => (
    <textarea value={s[k]} onChange={(e) => onChange({ ...s, [k]: e.target.value })} rows={rows} className="w-full resize-y rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:border-ambar focus:outline-none" />
  );
  return (
    <li className={`rounded-xl border ${first ? "border-ambar/60 bg-ambar/5" : "border-slate-200 bg-white"}`}>
      <div className="grid gap-2 px-3 py-3 xl:grid-cols-[132px_1fr_auto] xl:items-start">
        <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase text-slate-700">
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] ${first ? "bg-ambar text-carbon" : "bg-slate-100 text-slate-600"}`}>{i + 1}</span>
          <span className={first ? "text-ambar-dark" : ""}>{s.startSecond}–{s.endSecond} s · {s.label}</span>
        </p>
        <div className="min-w-0 space-y-1.5 text-sm">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Lo que dices</span>
            {editing ? field("spokenText", 3) : <p className={`font-medium leading-snug text-slate-900 ${open ? "" : "line-clamp-2"}`}>“{s.spokenText}”</p>}
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Qué mostrar</span>
            {editing ? field("visualDirection") : <p className={`text-xs leading-snug text-slate-600 ${open ? "" : "line-clamp-1"}`}>{s.visualDirection}</p>}
          </div>
          {(open || editing) && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">En pantalla</span>
              {editing ? field("onScreenText", 1) : <p className="text-xs font-bold text-slate-800">{s.onScreenText || "—"}</p>}
            </div>
          )}
        </div>
        {!editing && (
          <div className="flex items-center gap-1 xl:justify-end">
            <button onClick={async () => { try { await navigator.clipboard.writeText(s.spokenText); onCopied(`Bloque copiado · ${words(s.spokenText)} palabras`); } catch { /* sin clipboard */ } }} title="Copiar este bloque" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Copy size={14} /></button>
            <button onClick={() => setOpen((v) => !v)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">{open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button>
          </div>
        )}
      </div>
    </li>
  );
}

function Collapsible({ icon: I, title, badge, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left">
        <I size={15} className="text-ambar-dark" />
        <span className="text-sm font-bold text-slate-900">{title}</span>
        {badge && <span className="flex items-center gap-1 text-xs text-slate-500">· {badge} <CheckCircle2 size={14} className="text-sana" /></span>}
        <span className="ml-auto text-slate-400">{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
      </button>
      {open && <div className="border-t border-slate-100 px-3 py-3">{children}</div>}
    </div>
  );
}

export default function StructuredAnswer({ st, messageId, onSave, onSchedule, onAsk, onCopied, scheduled, rationaleClass = "xl:hidden" }) {
  const [tab, setTab] = useState("guion");
  const [view, setView] = useState("escaleta");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(st);
  const [saving, setSaving] = useState(false);
  const [more, setMore] = useState(false);
  const moreRef = useRef(null);
  useClickAway(moreRef, () => setMore(false));
  useEffect(() => { if (!editing) setDraft(st); }, [st, editing]);

  const cur = editing ? draft : st;
  const sections = cur.script?.sections || [];
  const save = async () => {
    setSaving(true);
    try { await onSave(messageId, { script: draft.script, caption: draft.caption }); setEditing(false); onCopied("Cambios guardados"); }
    catch (e) { onCopied(e.message); }
    finally { setSaving(false); }
  };
  const setSection = (i, sec) => setDraft((d) => ({ ...d, script: { ...d.script, sections: d.script.sections.map((x, j) => (j === i ? sec : x)) } }));

  return (
    <div className="space-y-3">
      {/* Plan */}
      {cur.plan && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ambar/20 text-ambar-dark"><Target size={20} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">Plan del video</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <span className="flex items-center gap-1 rounded-md bg-sana/10 px-2 py-1 text-xs font-semibold text-sana"><Target size={12} /> Objetivo: {cur.plan.objective}</span>
              <span className="flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700"><Clock size={12} /> {cur.plan.format} · {cur.plan.durationSeconds} s</span>
              <span className="flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700"><BarChart3 size={12} /> Tono: {cur.plan.tone}</span>
            </div>
            {cur.plan.centralIdea && <p className="mt-1.5 text-xs text-slate-600"><strong>Idea central:</strong> {cur.plan.centralIdea}</p>}
            {/* En pantallas sin el panel "Tu copiloto", el porqué va aquí. */}
            {cur.plan.rationale?.length > 0 && (
              <ul className={`mt-1.5 space-y-0.5 ${rationaleClass}`}>
                {cur.plan.rationale.map((r) => <li key={r} className="flex gap-1.5 text-[11px] text-slate-500"><CheckCircle2 size={12} className="mt-0.5 shrink-0 text-sana" />{r}</li>)}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-5 border-b border-slate-200 text-sm font-semibold">
        {[["guion", "Guion"], ["copy", "Copy"], ["publicacion", "Publicación"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-1 pb-2 ${tab === k ? "border-ambar text-slate-900" : "border-transparent text-slate-500 hover:text-slate-700"}`}>{l}</button>
        ))}
      </div>

      {tab === "guion" && cur.script && (
        <div className="rounded-xl border border-slate-200 bg-marfil/30 p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><MessageSquareText size={16} className="text-ambar-dark" /> {editing ? "Editando guion" : "Guion listo para grabar"}</p>
            {!editing && (
              <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
                {[["continuo", "Texto continuo"], ["escaleta", "Escaleta"]].map(([k, l]) => (
                  <button key={k} onClick={() => setView(k)} className={`rounded-md px-2.5 py-1 text-xs font-bold ${view === k ? "bg-ambar text-carbon" : "text-slate-600"}`}>{l}</button>
                ))}
              </div>
            )}
            {!editing && <span title="Texto continuo muestra únicamente lo que debes decir. Escaleta incluye tiempos y visuales." className="text-slate-400"><Info size={14} /></span>}
            <div className="ml-auto flex items-center gap-2">
              {editing ? (
                <>
                  <button onClick={() => { setEditing(false); setDraft(st); }} className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"><X size={13} /> Cancelar</button>
                  <button onClick={save} disabled={saving} className="flex items-center gap-1 rounded-lg bg-carbon px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60">{saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Guardar cambios</button>
                </>
              ) : (
                <>
                  <CopyMenu st={cur} onCopied={onCopied} />
                  <button onClick={() => setEditing(true)} className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"><Pencil size={13} /> Editar</button>
                  <div ref={moreRef} className="relative">
                    <button onClick={() => setMore((v) => !v)} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"><MoreHorizontal size={15} /></button>
                    {more && (
                      <div className="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-2xl">
                        {[["Hazlo más corto", "Hazlo más corto, sin perder el gancho."], ["Dame 3 hooks", "Dame 3 ganchos alternativos para este guion."], ["Cambia el cierre", "Cambia solo el cierre por otra acción."], ["Crear otra versión", "Crea otra versión distinta de este guion: cambia el gancho y el ángulo, mantén formato y duración."]].map(([l, m]) => (
                          <button key={l} onClick={() => { setMore(false); onAsk(m); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">{l}</button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {view === "continuo" && !editing ? (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-[15px] leading-relaxed text-slate-800">
              {sections.map((s) => <p key={s.id}>{s.spokenText}</p>)}
            </div>
          ) : (
            <ol className="space-y-2">
              {sections.map((s, i) => <SectionRow key={s.id + i} s={s} i={i} editing={editing} onChange={(sec) => setSection(i, sec)} onCopied={onCopied} />)}
            </ol>
          )}
          {!editing && view === "escaleta" && <p className="mt-1.5 text-right text-[10px] text-slate-400">También puedes copiar cada bloque por separado.</p>}
        </div>
      )}

      {(tab === "copy" || tab === "guion") && cur.caption && (
        tab === "copy" ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            {editing ? (
              <textarea value={draft.caption.text} onChange={(e) => setDraft((d) => ({ ...d, caption: { ...d.caption, text: e.target.value } }))} rows={6} className="w-full rounded-lg border border-slate-300 p-2 text-sm" />
            ) : (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{cur.caption.text}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">{(cur.caption.hashtags || []).map((h) => <span key={h} className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">{h}</span>)}</div>
            <button onClick={async () => { const t = `${cur.caption.text}\n\n${(cur.caption.hashtags || []).join(" ")}`; try { await navigator.clipboard.writeText(t); onCopied(`Copy copiado · ${words(t)} palabras`); } catch { /* sin clipboard */ } }} className="mt-3 flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"><Copy size={13} /> Copiar copy + hashtags</button>
          </div>
        ) : (
          <Collapsible icon={FileText} title="Copy para Instagram" badge="listo">
            <p className="whitespace-pre-wrap text-sm text-slate-800">{cur.caption.text}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{(cur.caption.hashtags || []).map((h) => <span key={h} className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">{h}</span>)}</div>
          </Collapsible>
        )
      )}

      {(tab === "publicacion" || tab === "guion") && cur.publishing && (
        tab === "publicacion" ? (
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
            <div><p className="text-[11px] font-semibold text-slate-500">Formato</p><p className="text-base font-extrabold text-slate-900">{cur.publishing.format}</p></div>
            <div><p className="text-[11px] font-semibold text-slate-500">Cuándo</p><p className="text-base font-extrabold text-slate-900">{cur.publishing.recommendedAt}</p></div>
            <div><p className="text-[11px] font-semibold text-slate-500">Por qué</p><p className="text-sm text-slate-700">{cur.publishing.reason}</p></div>
          </div>
        ) : (
          <Collapsible icon={Calendar} title={`Publicación · ${cur.publishing.recommendedAt} · ${cur.publishing.format}`} badge="">
            <p className="text-sm text-slate-700">{cur.publishing.reason}</p>
          </Collapsible>
        )
      )}

      {/* Fuentes */}
      {cur.sources?.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-white px-3 py-2">
          <summary className="cursor-pointer text-xs font-bold text-slate-600">Fuentes utilizadas ({cur.sources.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {cur.sources.map((src, i) => {
              const I = SOURCE_ICON[src.type] || Info;
              return (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                  <I size={13} className="mt-0.5 shrink-0 text-slate-400" />
                  <span>{src.url ? <a href={src.url} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 hover:underline">{src.label}</a> : <strong>{src.label}</strong>}{src.detail ? ` — ${src.detail}` : ""}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {/* Siguiente paso */}
      {cur.script && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-ambar/50 bg-ambar/10 px-4 py-3 no-print">
          <Flag size={18} className="text-ambar-dark" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-slate-900">{scheduled ? "Pieza agendada" : "Siguiente paso"}</p>
            <p className="text-xs text-slate-600">{scheduled ? `En tu Planificador: ${scheduled}` : "Agenda esta pieza en tu Planificador o genera otra versión."}</p>
          </div>
          {scheduled ? (
            <span className="flex items-center gap-1.5 text-sm font-bold text-sana"><Check size={16} /> Agendada</span>
          ) : (
            <>
              <button onClick={() => onSchedule(messageId, cur)} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95"><CalendarPlus size={15} /> Añadir al Planificador</button>
              <button onClick={() => onAsk("Crea otra versión distinta de este guion: cambia el gancho y el ángulo, mantén formato y duración.")} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Sparkles size={15} /> Crear otra versión</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
