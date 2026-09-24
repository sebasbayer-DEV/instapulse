// Pestaña "Estrategia": el copiloto de contenido, en versión simple.
// Conversaciones a la izquierda (plegable) y la conversación. Las respuestas
// pueden ser texto, una configuración guiada o un guion listo. Se puede
// detener una generación y nada se agenda sin confirmación.
import { useEffect, useMemo, useRef, useState } from "react";
import { Send, Square, Trash2, Sparkles, Loader2, Plus, Pencil, X, Globe, Search, Check, CalendarPlus, Copy, RotateCcw, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { getChat, sendChat, resetChat, addChatMessageToPlan, newConversation, renameConversation, deleteConversation, updateChatMessage } from "../lib/api.js";
import { timeAgo } from "../lib/timeAgo.js";
import Markdown from "./Copilot/Markdown.jsx";
import GuidedSetup from "./Copilot/GuidedSetup.jsx";
import StructuredAnswer from "./Copilot/StructuredAnswer.jsx";
import Explainer from "./Copilot/Explainer.jsx";
import Toast from "./Layout/Toast.jsx";
import { tx, locale } from "../lib/i18n.js";

const WEB_KEY = "instapulse:copilot-web";
const LEFT_KEY = "instapulse:copilot-left";
const DAY_INDEX = { domingo: 0, lunes: 1, martes: 2, "miércoles": 3, miercoles: 3, jueves: 4, viernes: 5, "sábado": 6, sabado: 6, sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
const readBool = (k, def) => { try { const v = localStorage.getItem(k); return v == null ? def : v === "on"; } catch { return def; } };
const writeBool = (k, v) => { try { localStorage.setItem(k, v ? "on" : "off"); } catch { /* sin storage */ } };

function nextDate(day) {
  const t = DAY_INDEX[(day || "").toLowerCase()];
  if (t == null) return null;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((t - d.getDay() + 7) % 7));
  return d;
}

// Etiqueta visible de cada grupo (las claves de groupOf son ids).
const GROUP_LABEL = () => ({ Hoy: tx("Hoy", "Today"), "Esta semana": tx("Esta semana", "This week"), Anteriores: tx("Anteriores", "Earlier") });

function groupOf(iso) {
  if (!iso) return "Anteriores";
  if (new Date(iso).toDateString() === new Date().toDateString()) return "Hoy";
  return (Date.now() - new Date(iso).getTime()) / 86400000 < 7 ? "Esta semana" : "Anteriores";
}

// Sugerencias mientras escribes, con los datos de la cuenta.
function suggestFor(input, knows) {
  const q = input.trim().toLowerCase();
  const out = [];
  if (!q) return out;
  const add = (t) => { if (t && !out.includes(t) && out.length < 3) out.push(t); };
  const base = input.trim();
  if (/guion|reel|video|graba|script|record/.test(q)) {
    add(tx(`${base} usando mi mejor formato`, `${base} using my best format`));
    if (knows.mejorTema) add(tx(`${base} sobre ${knows.mejorTema}`, `${base} about ${knows.mejorTema}`));
    add(tx(`${base}. Hazlo por mí`, `${base}. Do it for me`));
  } else if (/copy|caption|texto|pie|text/.test(q)) {
    add(tx(`${base} con el largo que mejor me rinde`, `${base} with the length that performs best for me`));
    add(tx(`${base} en 3 versiones`, `${base} in 3 versions`));
  } else if (/idea|qué publico|que publico|tema|what to post|topic/.test(q)) {
    add(tx(`${base} para esta semana`, `${base} for this week`));
    if (knows.audiencia) add(tx(`${base} para ${knows.audiencia}`, `${base} for ${knows.audiencia}`));
  } else if (q.length >= 12) {
    add(tx(`${base} y conviértelo en un guion`, `${base} and turn it into a script`));
  }
  return out;
}

function ScheduleConfirm({ pending, onCancel, onConfirm }) {
  const { st, busy, error } = pending;
  const d = nextDate(st.publishing?.dayOfWeek);
  const fecha = d ? d.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" }) : tx("Sin fecha", "No date");
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
        <h3 className="text-base font-extrabold text-slate-900">{tx("¿Añadir al Planificador?", "Add to Planner?")}</h3>
        <p className="mt-2 text-sm font-bold text-slate-800">{st.script?.title || st.plan?.centralIdea}</p>
        <p className="mt-0.5 text-sm text-slate-600">{fecha.charAt(0).toUpperCase() + fecha.slice(1)}{st.publishing?.time ? ` · ${st.publishing.time}` : ""} · {st.publishing?.format || st.plan?.format || "Reel"}</p>
        <p className="mt-3 text-xs text-slate-500">{tx("Se guarda como pieza planeada con el guion, el copy y los hashtags. No se publica nada.", "It’s saved as a planned post with the script, caption and hashtags. Nothing gets published.")}</p>
        {error && <p className="mt-2 text-xs text-quemada">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onCancel} disabled={busy} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">{tx("Cancelar", "Cancel")}</button>
          <button onClick={onConfirm} disabled={busy} className="flex items-center gap-1.5 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95 disabled:opacity-60">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <CalendarPlus size={14} />} {tx("Confirmar", "Confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StrategyChat({ demo, onGoToPlanner, prefill, onPrefillConsumed, knows = {} }) {
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const [preview, setPreview] = useState("");
  const [streamText, setStreamText] = useState("");
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [renameText, setRenameText] = useState("");
  const [web, setWeb] = useState(() => readBool(WEB_KEY, true));
  const [left, setLeft] = useState(() => readBool(LEFT_KEY, true));
  const [pendingSchedule, setPendingSchedule] = useState(null);
  const [scheduled, setScheduled] = useState({});
  const [toast, setToast] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const sentPrefill = useRef(null);
  const abortRef = useRef(null);

  const applyChat = (r) => {
    setMessages(r.messages || []);
    setConversations(r.conversations || []);
    setActiveId(r.activeId || null);
  };

  useEffect(() => {
    if (demo) return;
    getChat().then((r) => { applyChat(r); setLoaded(true); }).catch(() => setLoaded(true));
  }, [demo]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending, preview, streamText]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setError(null);
    setInput("");
    setSending(true);
    setStatus("");
    setPreview("");
    setStreamText("");
    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: "user", content, at: new Date().toISOString() }]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const r = await sendChat(content, (d) => setStreamText((t) => t + d), { conversationId: activeId, onStatus: setStatus, onPreview: setPreview, webSearch: web, signal: controller.signal });
      setMessages(r.messages);
      if (r.conversationId) setActiveId(r.conversationId);
      getChat(r.conversationId).then((c) => setConversations(c.conversations || [])).catch(() => {});
    } catch (e) {
      if (controller.signal.aborted) {
        // El servidor guarda el mensaje y la nota de "detenida"; se recarga cuando termina de cortar.
        setTimeout(() => getChat(activeId).then(applyChat).catch(() => {}), 800);
      } else {
        setError(e.message);
        getChat(activeId).then(applyChat).catch(() => {});
      }
    } finally {
      abortRef.current = null;
      setSending(false);
      setStatus("");
      setPreview("");
      setStreamText("");
      inputRef.current?.focus();
    }
  };
  const stop = () => abortRef.current?.abort();

  useEffect(() => {
    if (!prefill || !loaded || demo || sentPrefill.current === prefill) return;
    sentPrefill.current = prefill;
    onPrefillConsumed?.();
    send(prefill);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill, loaded, demo]);

  const suggestions = useMemo(() => suggestFor(input, knows), [input, knows]);

  if (demo) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <Sparkles size={24} className="mx-auto text-ambar" />
        <p className="mt-3 font-extrabold text-slate-900">{tx("El copiloto trabaja con datos reales", "Copilot works with real data")}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{tx("Sal del modo demo para usarlo.", "Exit demo mode to use it.")}</p>
      </section>
    );
  }

  const active = conversations.find((c) => c.id === activeId);
  const lastWithScript = [...messages].reverse().find((m) => m.structured?.script);
  const lastSt = [...messages].reverse().find((m) => m.role === "assistant")?.structured;

  const openConversation = async (id) => { if (id !== activeId && !sending) applyChat(await getChat(id)); };
  const startNew = async () => {
    if (sending) return;
    const r = await newConversation();
    applyChat({ messages: [], conversations: r.conversations, activeId: r.activeId });
    inputRef.current?.focus();
  };
  const removeConversation = async (id) => {
    if (!window.confirm(tx("¿Borrar esta conversación?", "Delete this conversation?"))) return;
    const r = await deleteConversation(id);
    if (id === activeId) applyChat(await getChat(r.activeId || undefined));
    else setConversations(r.conversations || []);
  };
  const saveRename = async (id) => {
    const r = await renameConversation(id, renameText);
    setConversations(r.conversations || []);
    setRenaming(null);
  };
  const saveEdit = async (id, patch) => {
    const m = await updateChatMessage(id, patch);
    setMessages((prev) => prev.map((x) => (x.id === id ? m : x)));
  };
  const confirmSchedule = async () => {
    setPendingSchedule((p) => ({ ...p, busy: true, error: null }));
    try {
      const r = await addChatMessageToPlan(pendingSchedule.id);
      setScheduled((s) => ({ ...s, [pendingSchedule.id]: true }));
      setPendingSchedule(null);
      setToast({ message: r.alreadyScheduled ? tx("Ya estaba en el Planificador", "Already in Planner") : tx("Añadido al Planificador", "Added to Planner"), action: { label: tx("Abrir", "Open"), onClick: onGoToPlanner } });
    } catch (e) {
      setPendingSchedule((p) => ({ ...p, busy: false, error: e.message }));
    }
  };
  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
    if (e.key === "Tab" && suggestions[0]) { e.preventDefault(); setInput(suggestions[0]); }
  };

  const quick = lastSt?.mode === "guided_setup"
    ? [tx("Decide por mí", "Decide for me"), tx("Quiero más alcance", "I want more reach")]
    : lastWithScript
      ? [tx("Hazlo más corto", "Make it shorter"), tx("Dame 3 ganchos distintos", "Give me 3 different hooks"), tx("Cambia el cierre", "Change the ending")]
      : [];
  const chips = suggestions.length ? suggestions : quick;

  const starters = [
    knows.mejorTema ? tx(`Crea un guion sobre ${knows.mejorTema} con mi mejor formato`, `Write a script about ${knows.mejorTema} in my best format`) : tx("Crea un guion con mi mejor formato", "Write a script in my best format"),
    tx("¿Qué publico esta semana?", "What should I post this week?"),
    tx("Explícame cómo va mi cuenta", "Explain how my account is doing"),
  ];

  const filtered = conversations.filter((c) => !query.trim() || c.title.toLowerCase().includes(query.trim().toLowerCase()));
  const groups = ["Hoy", "Esta semana", "Anteriores"].map((g) => ({ g, items: filtered.filter((c) => groupOf(c.updatedAt) === g) })).filter((x) => x.items.length);

  return (
    <div className="flex h-[calc(100vh-7.5rem)] min-h-[560px] gap-3">
      {/* Conversaciones */}
      {left ? (
        <aside className="hidden w-60 shrink-0 flex-col rounded-2xl border border-slate-200 bg-white lg:flex no-print">
          <div className="flex items-center gap-1.5 px-3 pt-3">
            <button onClick={() => { setLeft(false); writeBool(LEFT_KEY, false); }} title={tx("Ocultar chats", "Hide chats")} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><PanelLeftClose size={15} /></button>
            <p className="flex-1 text-sm font-extrabold text-slate-900">Chats</p>
            <button onClick={startNew} className="flex items-center gap-1 rounded-md bg-carbon px-2.5 py-1.5 text-xs font-bold text-white hover:bg-accent-dark"><Plus size={13} /> {tx("Nuevo", "New")}</button>
          </div>
          <div className="relative mx-3 mt-2">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Buscar", "Search")} className="w-full rounded-md border border-slate-200 py-1.5 pl-7 pr-2 text-xs focus:border-ambar focus:outline-none" />
          </div>
          <div className="mt-2 flex-1 overflow-y-auto px-2 pb-2">
            {conversations.length === 0 && <p className="px-2 py-3 text-xs text-slate-500">{tx("Aquí quedan tus conversaciones.", "Your conversations will show up here.")}</p>}
            {groups.map(({ g, items }) => (
              <div key={g}>
                <p className="px-2 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">{GROUP_LABEL()[g] || g}</p>
                {items.map((c) => (
                  <div key={c.id} className={`group rounded-md ${c.id === activeId ? "bg-slate-100" : "hover:bg-slate-50"}`}>
                    {renaming === c.id ? (
                      <form onSubmit={(e) => { e.preventDefault(); saveRename(c.id); }} className="flex items-center gap-1 p-1.5">
                        <input autoFocus value={renameText} onChange={(e) => setRenameText(e.target.value)} className="min-w-0 flex-1 rounded border border-slate-300 px-1.5 py-1 text-xs" />
                        <button type="submit" className="text-sana"><Check size={13} /></button>
                        <button type="button" onClick={() => setRenaming(null)} className="text-slate-400"><X size={13} /></button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-1 px-2 py-2">
                        <button onClick={() => openConversation(c.id)} className="min-w-0 flex-1 text-left">
                          <span className={`block truncate text-xs ${c.id === activeId ? "font-bold text-slate-900" : "text-slate-700"}`}>{c.title}</span>
                          <span className="block text-[10px] text-slate-400">{c.updatedAt ? timeAgo(c.updatedAt).toLowerCase() : ""}</span>
                        </button>
                        <span className="flex shrink-0 gap-1 opacity-0 group-hover:opacity-100">
                          <button onClick={() => { setRenaming(c.id); setRenameText(c.title); }} title={tx("Renombrar", "Rename")} className="text-slate-400 hover:text-slate-700"><Pencil size={11} /></button>
                          <button onClick={() => removeConversation(c.id)} title={tx("Borrar", "Delete")} className="text-slate-400 hover:text-quemada"><Trash2 size={11} /></button>
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </aside>
      ) : (
        <div className="hidden shrink-0 flex-col gap-1.5 lg:flex no-print">
          <button onClick={() => { setLeft(true); writeBool(LEFT_KEY, true); }} title={tx("Ver chats", "Show chats")} className="rounded-md border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-900"><PanelLeftOpen size={15} /></button>
          <button onClick={startNew} title={tx("Nuevo chat", "New chat")} className="rounded-md bg-carbon p-2 text-white"><Plus size={15} /></button>
        </div>
      )}

      {/* Conversación */}
      <section className="flex min-w-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-2.5">
          <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-slate-900">{active?.title || tx("Nueva conversación", "New conversation")}</p>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600" title={tx("Buscar en internet cuando el tema dependa de hechos reales", "Search the web when the topic depends on real-world facts")}>
            <input type="checkbox" checked={web} onChange={() => { setWeb(!web); writeBool(WEB_KEY, !web); }} className="accent-[#E8A33D]" />
            <Globe size={13} /> {tx("Buscar en internet", "Search the web")}
          </label>
          {messages.length > 0 && (
            <button onClick={async () => { if (window.confirm(tx("¿Vaciar esta conversación?", "Clear this conversation?"))) applyChat(await resetChat()); }} title={tx("Vaciar", "Clear")} className="text-slate-400 hover:text-quemada no-print"><Trash2 size={14} /></button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-6 px-5 py-5">
            {messages.length === 0 && !sending && (
              <div className="pt-16 text-center">
                <p className="text-xl font-extrabold text-slate-900">{tx("¿Qué creamos hoy?", "What are we creating today?")}</p>
                <p className="mt-1 text-sm text-slate-500">{tx("Uso tus datos para proponerte formato, guion, copy y horario.", "I use your data to suggest format, script, caption and timing.")}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {starters.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:border-slate-400">{s}</button>)}
                </div>
              </div>
            )}

            {messages.map((m, idx) => {
              if (m.role === "user") {
                return (
                  <div key={m.id} className="flex justify-end">
                    <p className="max-w-[80%] whitespace-pre-wrap rounded-2xl bg-slate-100 px-4 py-2.5 text-sm leading-relaxed text-slate-800">{m.content}</p>
                  </div>
                );
              }
              if (m.stopped) return <p key={m.id} className="text-xs italic text-slate-400">{tx("Generación detenida.", "Generation stopped.")}</p>;
              const st = m.structured;
              const isLast = idx === messages.length - 1;
              return (
                <div key={m.id} className="space-y-3">
                  {st ? (
                    <>
                      {st.intro && <p className="text-[15px] leading-relaxed text-slate-800">{st.intro}</p>}
                      {st.mode === "message" && st.answer && <Markdown text={st.answer} />}
                      {st.mode === "message" && st.explainer && <Explainer ex={st.explainer} />}
                      {st.mode === "guided_setup" && st.guidedSetup && (
                        <GuidedSetup setup={st.guidedSetup} active={isLast && !sending} onSubmit={send} onAuto={() => send(tx("Hazlo por mí: decide tú con mis datos y genera el guion.", "Do it for me: decide based on my data and write the script."))} />
                      )}
                      {st.mode === "structured_answer" && st.script && (
                        <StructuredAnswer st={st} messageId={m.id} scheduled={scheduled[m.id]} onSave={saveEdit} onAsk={send} onCopied={(t) => setToast({ message: t })} onSchedule={(id, cur) => setPendingSchedule({ id, st: cur })} />
                      )}
                    </>
                  ) : (
                    <>
                      <Markdown text={m.content} />
                      {m.sources?.length > 0 && <p className="text-xs text-slate-500"><strong>{tx("Fuentes:", "Sources:")}</strong> {m.sources.slice(0, 4).map((s, i) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">{i ? " · " : ""}{s.title}</a>)}</p>}
                    </>
                  )}
                  {!st?.script && st?.mode !== "guided_setup" && (
                    <button onClick={async () => { try { await navigator.clipboard.writeText(m.content); setToast({ message: tx("Copiado", "Copied") }); } catch { /* sin clipboard */ } }} className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 no-print"><Copy size={11} /> {tx("Copiar", "Copy")}</button>
                  )}
                  {m.truncated && isLast && !sending && (
                    <button onClick={() => send(tx("Continúa exactamente donde quedaste.", "Continue exactly where you left off."))} className="flex items-center gap-1.5 text-xs font-semibold text-ambar-dark hover:underline"><RotateCcw size={12} /> {tx("Se cortó · Reintentar", "Cut off · Retry")}</button>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="space-y-2">
                {preview ? <p className="text-[15px] leading-relaxed text-slate-800">{preview}</p> : streamText ? <Markdown text={streamText} /> : null}
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  {/internet|web/i.test(status) ? <Globe size={13} className="animate-pulse text-blue-600" /> : <Loader2 size={13} className="animate-spin" />}
                  {status || (preview ? tx("Escribiendo el guion…", "Writing the script…") : tx("Pensando…", "Thinking…"))}
                </p>
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>

        {/* Compositor: sugerencias arriba, pequeñas */}
        <div className="border-t border-slate-100 px-5 pb-3 pt-2 no-print">
          <div className="mx-auto max-w-3xl">
            {error && <p className="mb-1.5 text-xs text-quemada">{error}</p>}
            {chips.length > 0 && !sending && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {chips.map((c, i) => (
                  <button key={c} onClick={() => send(c)} className="max-w-full truncate rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-slate-400 hover:text-slate-900">
                    {suggestions.length && i === 0 ? <span className="text-slate-400">Tab · </span> : null}{c}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 focus-within:border-ambar">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={Math.min(5, Math.max(1, input.split("\n").length))}
                placeholder={tx("Escribe qué quieres crear o ajustar…", "Tell me what you want to create or tweak…")}
                className="min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {sending ? (
                <button onClick={stop} title={tx("Detener", "Stop")} className="shrink-0 rounded-lg bg-carbon p-2 text-white hover:bg-accent-dark"><Square size={14} fill="currentColor" /></button>
              ) : (
                <button onClick={() => send()} disabled={!input.trim()} title={tx("Enviar", "Send")} className="shrink-0 rounded-lg bg-ambar p-2 text-carbon hover:brightness-95 disabled:opacity-40"><Send size={15} /></button>
              )}
            </div>
          </div>
        </div>
      </section>

      {pendingSchedule && <ScheduleConfirm pending={pendingSchedule} onCancel={() => setPendingSchedule(null)} onConfirm={confirmSchedule} />}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
