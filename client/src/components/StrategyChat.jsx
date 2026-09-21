// Pestaña "Estrategia": el copiloto de contenido. Tres columnas:
// conversaciones guardadas, la conversación (con respuestas estructuradas:
// configuración guiada, guion por bloques, copy y publicación) y el panel
// "Tu copiloto" (en qué paso vas, por qué eligió cada cosa, atajos).
// Nada se agenda sin confirmación. Las páginas mandan aquí sus botones de crear.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Send, Trash2, Sparkles, Loader2, Target, Users, MessageCircle, FlaskConical, ListChecks, Plus, MessageSquare, Pencil, X, Globe, Brain,
  Search, Check, CheckCircle2, ChevronDown, ChevronUp, Calendar, Clock, BarChart3, Lightbulb, Scissors, Flame, FileText, SlidersHorizontal,
  ShieldCheck, Rocket, Clapperboard, RotateCcw, CalendarPlus, Copy, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen,
} from "lucide-react";
import { getChat, sendChat, resetChat, addChatMessageToPlan, newConversation, renameConversation, deleteConversation, updateChatMessage } from "../lib/api.js";
import { timeAgo } from "../lib/timeAgo.js";
import Markdown from "./Copilot/Markdown.jsx";
import GuidedSetup from "./Copilot/GuidedSetup.jsx";
import StructuredAnswer from "./Copilot/StructuredAnswer.jsx";
import Toast from "./Layout/Toast.jsx";


const WEB_KEY = "instapulse:copilot-web";
// Paneles laterales plegables: la preferencia queda en el navegador.
const PANELS_KEY = "instapulse:copilot-panels";
function readPanels() {
  try { return { left: true, right: true, ...JSON.parse(localStorage.getItem(PANELS_KEY) || "{}") }; } catch { return { left: true, right: true }; }
}
const DAY_INDEX = { domingo: 0, lunes: 1, martes: 2, "miércoles": 3, miercoles: 3, jueves: 4, viernes: 5, "sábado": 6, sabado: 6 };

// Próxima fecha de un día de la semana (hoy cuenta), como la calcula el servidor.
function nextDate(day) {
  const t = DAY_INDEX[(day || "").toLowerCase()];
  if (t == null) return null;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((t - d.getDay() + 7) % 7));
  return d;
}

// Grupos de la lista de conversaciones.
function groupOf(iso) {
  if (!iso) return "Anteriores";
  const days = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (new Date(iso).toDateString() === new Date().toDateString()) return "Hoy";
  if (days < 7) return "Esta semana";
  return "Anteriores";
}

// Sugerencias mientras escribes, con los datos de la cuenta.
function suggestFor(input, knows) {
  const q = input.trim().toLowerCase();
  const out = [];
  if (!q) return out;
  const add = (t) => { if (t && !out.includes(t) && out.length < 3) out.push(t); };
  const base = input.trim();
  if (/guion|reel|video|graba/.test(q)) {
    add(`${base} usando mi mejor formato.`);
    if (knows.mejorTema) add(`${base} sobre ${knows.mejorTema}.`);
    add(`${base} — hazlo por mí con mis datos.`);
  } else if (/copy|caption|texto|pie/.test(q)) {
    add(`${base} con la longitud y el llamado a la acción que mejor me rinden.`);
    add(`${base} en 3 versiones: corta, media y larga.`);
  } else if (/idea|qué publico|que publico|tema/.test(q)) {
    add(`${base} para esta semana, basadas en lo que mejor me funciona.`);
    if (knows.audiencia) add(`${base} pensadas para ${knows.audiencia}.`);
  } else if (/por qué|porque|cómo va|como va|métrica|metrica|engagement|alcance/.test(q)) {
    add(`${base} — explícamelo en palabras simples.`);
    add(`${base} y dime qué debería cambiar primero.`);
  } else if (q.length >= 12) {
    add(`${base} y conviértelo en un guion con mi mejor formato.`);
  }
  return out;
}

// Confirmación antes de agendar: fecha, hora, formato, título y acción.
function ScheduleConfirm({ pending, onCancel, onConfirm }) {
  const { st, busy, error } = pending;
  const d = nextDate(st.publishing?.dayOfWeek);
  const fecha = d ? d.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }) : "Sin fecha (la eliges en el Planificador)";
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="border-b border-slate-200 p-5">
          <p className="text-[11px] font-extrabold uppercase tracking-marca text-ambar-dark">Confirmar</p>
          <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">¿Añadimos esta pieza al Planificador?</h3>
        </div>
        <dl className="space-y-2.5 p-5 text-sm">
          {[["Título", st.script?.title || st.plan?.centralIdea], ["Fecha", fecha.charAt(0).toUpperCase() + fecha.slice(1)], ["Hora", st.publishing?.time || "—"], ["Formato", st.publishing?.format || st.plan?.format || "Reel"]].map(([k, v]) => (
            <div key={k} className="grid grid-cols-[80px_1fr] gap-2"><dt className="font-semibold text-slate-500">{k}</dt><dd className="font-bold text-slate-900">{v}</dd></div>
          ))}
          <p className="rounded-lg bg-marfil px-3 py-2 text-xs text-slate-700"><strong>Qué pasará:</strong> se crea una pieza "planeada" con el guion (escaleta), el copy y los hashtags. No se publica nada en Instagram.</p>
          {error && <p className="text-xs text-quemada">{error}</p>}
        </dl>
        <div className="flex justify-end gap-2 border-t border-slate-200 p-4">
          <button onClick={onCancel} disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button onClick={onConfirm} disabled={busy} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95 disabled:opacity-60">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <CalendarPlus size={14} />} Confirmar y agendar
          </button>
        </div>
      </div>
    </div>
  );
}

function Stepper({ steps, current }) {
  return (
    <ol className="flex items-start">
      {steps.map((s, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <li key={s} className="flex flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={`h-px flex-1 ${i === 0 ? "opacity-0" : done || on ? "bg-sana" : "bg-slate-200"}`} />
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${done ? "bg-sana text-white" : on ? "bg-ambar text-carbon" : "border border-slate-300 bg-white text-slate-500"}`}>{done ? <Check size={14} /> : i + 1}</span>
              <span className={`h-px flex-1 ${i === steps.length - 1 ? "opacity-0" : done ? "bg-sana" : "bg-slate-200"}`} />
            </div>
            <span className={`mt-1 text-[11px] ${on ? "font-bold text-slate-900" : "text-slate-500"}`}>{s}</span>
          </li>
        );
      })}
    </ol>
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
  const [editingTitle, setEditingTitle] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [web, setWeb] = useState(() => { try { return localStorage.getItem(WEB_KEY) !== "off"; } catch { return true; } });
  const [pendingSchedule, setPendingSchedule] = useState(null);
  const [scheduled, setScheduled] = useState({}); // messageId -> texto
  const [toast, setToast] = useState(null);
  const [panels, setPanels] = useState(readPanels);
  const togglePanel = (side) => setPanels((p) => {
    const next = { ...p, [side]: !p[side] };
    try { localStorage.setItem(PANELS_KEY, JSON.stringify(next)); } catch { /* sin storage */ }
    return next;
  });
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const sentPrefill = useRef(null);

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
    try {
      const r = await sendChat(content, (d) => setStreamText((t) => t + d), { conversationId: activeId, onStatus: setStatus, onPreview: setPreview, webSearch: web });
      setMessages(r.messages);
      if (r.conversationId) setActiveId(r.conversationId);
      getChat(r.conversationId).then((c) => setConversations(c.conversations || [])).catch(() => {});
    } catch (e) {
      setError(e.message);
      getChat(activeId).then(applyChat).catch(() => {});
    } finally {
      setSending(false);
      setStatus("");
      setPreview("");
      setStreamText("");
      inputRef.current?.focus();
    }
  };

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
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm print-card">
        <Sparkles size={28} className="mx-auto text-ambar" />
        <p className="mt-3 text-lg font-extrabold text-slate-900">Tu copiloto trabaja con datos reales</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Sal del modo demo para usarlo: conoce tu diagnóstico, tu fórmula, tu audiencia y tus comentarios, busca en internet y convierte cualquier idea en un guion listo para grabar.</p>
      </section>
    );
  }

  const active = conversations.find((c) => c.id === activeId);
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const lastSt = lastAssistant?.structured;
  const lastWithScript = [...messages].reverse().find((m) => m.structured?.script);

  // Paso del copiloto.
  let steps = ["Idea", "Guion", "Revisar", "Programar"];
  let current = 0;
  if (lastSt?.mode === "guided_setup") { steps = ["Idea", "Configurar", "Guion", "Programar"]; current = 1; }
  else if (lastWithScript) current = scheduled[lastWithScript.id] ? 4 : 2;

  const openConversation = async (id) => { if (id !== activeId && !sending) applyChat(await getChat(id)); };
  const startNew = async () => {
    if (sending) return;
    const r = await newConversation();
    applyChat({ messages: [], conversations: r.conversations, activeId: r.activeId });
    inputRef.current?.focus();
  };
  const removeConversation = async (id) => {
    if (!window.confirm("¿Borrar esta conversación?")) return;
    const r = await deleteConversation(id);
    if (id === activeId) applyChat(await getChat(r.activeId || undefined));
    else setConversations(r.conversations || []);
  };
  const saveRename = async (id, title) => {
    const r = await renameConversation(id, title);
    setConversations(r.conversations || []);
    setRenaming(null);
    setEditingTitle(false);
  };
  const toggleWeb = () => { const v = !web; setWeb(v); try { localStorage.setItem(WEB_KEY, v ? "on" : "off"); } catch { /* sin storage */ } };

  const saveEdit = async (id, patch) => {
    const m = await updateChatMessage(id, patch);
    setMessages((prev) => prev.map((x) => (x.id === id ? m : x)));
  };
  const confirmSchedule = async () => {
    setPendingSchedule((p) => ({ ...p, busy: true, error: null }));
    try {
      const r = await addChatMessageToPlan(pendingSchedule.id);
      const it = r.item;
      setScheduled((s) => ({ ...s, [pendingSchedule.id]: `${it.titulo}${it.fecha ? ` · ${it.fecha}${it.hora ? ` ${it.hora}` : ""}` : ""}` }));
      setPendingSchedule(null);
      setToast({ message: r.alreadyScheduled ? "Ya estaba en el Planificador" : "Agendado en el Planificador", action: { label: "Abrir", onClick: onGoToPlanner } });
    } catch (e) {
      setPendingSchedule((p) => ({ ...p, busy: false, error: e.message }));
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
    if (e.key === "Tab" && suggestions[0]) { e.preventDefault(); setInput(suggestions[0]); }
  };

  const quick = lastSt?.mode === "guided_setup"
    ? [["Decide por mí", "Hazlo por mí: decide tú con mis datos y genera el guion."], ["Quiero más alcance", "Quiero más alcance: ajusta las decisiones para eso y genera el guion."], ["Hazlo nostálgico", "Usa un tono nostálgico y genera el guion."]]
    : lastWithScript
      ? [["Hazlo más corto", "Hazlo más corto, sin perder el gancho."], ["Dame 3 hooks", "Dame 3 ganchos alternativos para este guion."], ["Cambia el cierre", "Cambia solo el cierre por otra acción."]]
      : [];

  const sourcesChips = [
    knows.temas ? { icon: Target, label: `${knows.temas} temas · ${knows.hooks} hooks` } : null,
    knows.diagnostico ? { icon: Brain, label: "Diagnóstico" } : null,
    knows.formula ? { icon: FlaskConical, label: "Fórmula ganadora" } : null,
    knows.audienciaOk ? { icon: Users, label: "Audiencia" } : null,
    knows.comentarios ? { icon: MessageCircle, label: "Comentarios" } : null,
    { icon: Calendar, label: "Planificador" },
  ].filter(Boolean);

  const starters = [
    knows.mejorTema ? `Ayúdame a crear un video sobre ${knows.mejorTema} usando mi mejor formato.` : "Ayúdame a crear un video usando mi mejor formato.",
    knows.focoMes ? `¿Qué publico esta semana para avanzar en mi foco del mes?` : "¿Qué me conviene publicar esta semana?",
    "Explícame en palabras simples cómo va mi cuenta.",
    knows.pregunta ? `Mi audiencia pregunta "${knows.pregunta}". Hazme un Reel que lo responda.` : "Investiga una historia real y conviértela en un guion con fuentes.",
  ];

  const filtered = conversations.filter((c) => !query.trim() || c.title.toLowerCase().includes(query.trim().toLowerCase()));
  const groups = ["Hoy", "Esta semana", "Anteriores"].map((g) => ({ g, items: filtered.filter((c) => groupOf(c.updatedAt) === g) })).filter((x) => x.items.length);

  const rationale = lastWithScript?.structured?.plan?.rationale || [];
  const rationaleIcons = [BarChart3, Users, Clock, Target];

  return (
    <div className="flex h-[calc(100vh-7.5rem)] min-h-[620px] flex-col gap-3">
      <div className="flex min-h-0 flex-1 gap-3">
        {/* Conversaciones (plegable) */}
        {!panels.left && (
          <aside className="hidden w-12 shrink-0 flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white py-3 shadow-sm lg:flex no-print">
            <button onClick={() => togglePanel("left")} title="Mostrar conversaciones" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><PanelLeftOpen size={17} /></button>
            <button onClick={startNew} title="Nuevo chat" className="rounded-lg bg-ambar p-2 text-carbon hover:brightness-95"><Plus size={16} /></button>
            <span className="mt-1 h-px w-6 bg-slate-100" />
            {conversations.slice(0, 6).map((c) => (
              <button key={c.id} onClick={() => openConversation(c.id)} title={c.title} className={`rounded-lg p-2 ${c.id === activeId ? "bg-ambar/15 text-ambar-dark" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"}`}><MessageSquare size={15} /></button>
            ))}
          </aside>
        )}
        <aside className={`${panels.left ? "lg:flex" : ""} hidden min-h-0 w-[244px] shrink-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm no-print`}>
          <div className="flex items-center justify-between gap-2 px-4 pt-4">
            <p className="text-sm font-extrabold text-slate-900">Conversaciones</p>
            <button onClick={startNew} className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-ambar px-2.5 py-1.5 text-xs font-extrabold text-carbon hover:brightness-95"><Plus size={13} /> Nuevo chat</button>
          </div>
          <div className="mx-4 mt-3 flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar conversación" className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs focus:border-ambar focus:outline-none" />
            </div>
            <button onClick={() => togglePanel("left")} title="Ocultar conversaciones" className="shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"><PanelLeftClose size={16} /></button>
          </div>
          <div className="mt-3 flex-1 overflow-y-auto px-2 pb-3">
            {conversations.length === 0 && <p className="px-2 py-3 text-xs text-slate-500">Tus conversaciones quedan guardadas aquí.</p>}
            {groups.map(({ g, items }) => (
              <div key={g} className="mb-2">
                <p className="px-2 pb-1 pt-2 text-[11px] font-semibold text-slate-400">{g}</p>
                {items.map((c) => (
                  <div key={c.id} className={`group rounded-xl ${c.id === activeId ? "bg-ambar/10 ring-1 ring-ambar/40" : "hover:bg-slate-50"}`}>
                    {renaming === c.id ? (
                      <form onSubmit={(e) => { e.preventDefault(); saveRename(c.id, renameText); }} className="flex items-center gap-1 p-2">
                        <input autoFocus value={renameText} onChange={(e) => setRenameText(e.target.value)} className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs" />
                        <button type="submit" className="text-sana"><Check size={14} /></button>
                        <button type="button" onClick={() => setRenaming(null)} className="text-slate-400"><X size={14} /></button>
                      </form>
                    ) : (
                      <div className="flex items-start gap-2.5 px-2.5 py-2.5">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${c.id === activeId ? "bg-ambar/25 text-ambar-dark" : "bg-slate-100 text-slate-500"}`}><MessageSquare size={14} /></span>
                        <button onClick={() => openConversation(c.id)} className="min-w-0 flex-1 text-left">
                          <span className="block truncate text-xs font-bold text-slate-900">{c.title}</span>
                          <span className="mt-0.5 block text-[10px] text-slate-500">{c.count} mensajes · {c.updatedAt ? timeAgo(c.updatedAt).toLowerCase() : ""}</span>
                        </button>
                        <span className="flex shrink-0 gap-1 opacity-0 group-hover:opacity-100">
                          <button onClick={() => { setRenaming(c.id); setRenameText(c.title); }} title="Renombrar" className="text-slate-400 hover:text-slate-700"><Pencil size={12} /></button>
                          <button onClick={() => removeConversation(c.id)} title="Borrar" className="text-slate-400 hover:text-quemada"><Trash2 size={12} /></button>
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </aside>

        {/* Conversación */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-3">
            <div className="flex items-center gap-2">
              {editingTitle && active ? (
                <form onSubmit={(e) => { e.preventDefault(); saveRename(active.id, renameText); }} className="flex flex-1 items-center gap-2">
                  <input autoFocus value={renameText} onChange={(e) => setRenameText(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1 text-base font-extrabold" />
                  <button type="submit" className="text-sana"><Check size={16} /></button>
                  <button type="button" onClick={() => setEditingTitle(false)} className="text-slate-400"><X size={16} /></button>
                </form>
              ) : (
                <>
                  <h2 className="truncate text-lg font-extrabold text-slate-900">{active?.title || "Nueva conversación"}</h2>
                  {active && <button onClick={() => { setEditingTitle(true); setRenameText(active.title); }} className="text-slate-400 hover:text-slate-700"><Pencil size={14} /></button>}
                  {messages.length > 0 && (
                    <button onClick={async () => { if (window.confirm("¿Vaciar esta conversación?")) applyChat(await resetChat()); }} title="Vaciar conversación" className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-quemada no-print"><Trash2 size={15} /></button>
                  )}
                </>
              )}
            </div>
            {active && messages.length > 0 && <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500"><CheckCircle2 size={12} className="text-sana" /> Guardado automáticamente</p>}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button onClick={() => setShowSources((v) => !v)} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
                {showSources ? <ChevronUp size={13} /> : <ChevronDown size={13} />} Fuentes activas
              </button>
              {(showSources ? sourcesChips : sourcesChips.slice(0, 4)).map((c) => (
                <span key={c.label} className="flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600"><c.icon size={12} /> {c.label}</span>
              ))}
              <label className="ml-auto flex cursor-pointer items-center gap-2 border-l border-slate-200 pl-3 text-xs font-semibold text-slate-700">
                <button role="switch" aria-checked={web} onClick={toggleWeb} className={`relative h-5 w-9 rounded-full transition ${web ? "bg-ambar" : "bg-slate-300"}`}>
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${web ? "left-[18px]" : "left-0.5"}`} />
                </button>
                <Globe size={13} /> Buscar en internet
              </label>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {messages.length === 0 && !sending && (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-carbon text-ambar"><Sparkles size={26} /></span>
                <div>
                  <p className="text-lg font-extrabold text-slate-900">¿Qué creamos hoy?</p>
                  <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Ya revisé tus datos. Cuéntame qué quieres crear y lo construimos paso a paso: te propongo formato, guion, copy y horario. Nada se publica sin tu aprobación.</p>
                </div>
                <div className="grid max-w-2xl gap-2 sm:grid-cols-2">
                  {starters.map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-xl border border-slate-200 bg-marfil/60 px-3.5 py-2.5 text-left text-xs text-slate-700 transition hover:border-ambar hover:bg-ambar/10">{s}</button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => {
              if (m.role === "user") {
                return (
                  <div key={m.id} className="flex justify-end">
                    <div className="flex max-w-[80%] items-start gap-2 rounded-2xl bg-blue-50 px-3.5 py-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-blue-600"><Users size={12} /></span>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{m.content}</p>
                      {m.at && <span className="shrink-0 self-end text-[10px] text-slate-400">{new Date(m.at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</span>}
                    </div>
                  </div>
                );
              }
              const st = m.structured;
              const isLast = idx === messages.length - 1;
              return (
                <div key={m.id} className="flex gap-3">
                  <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ambar/20 text-ambar-dark"><Sparkles size={16} /></span>
                  <div className="min-w-0 flex-1 space-y-3">
                    {st ? (
                      <>
                        {st.intro && <p className="text-[14px] leading-relaxed text-slate-800">{st.intro}</p>}
                        {st.mode === "message" && st.answer && <div className="rounded-xl border border-slate-200 bg-white px-4 py-3"><Markdown text={st.answer} /></div>}
                        {st.mode === "guided_setup" && st.guidedSetup && (
                          <GuidedSetup setup={st.guidedSetup} active={isLast && !sending} onSubmit={send} onAuto={() => send("Hazlo por mí: decide tú con mis datos y genera el guion.")} />
                        )}
                        {st.mode === "structured_answer" && (
                          <StructuredAnswer st={st} messageId={m.id} rationaleClass={panels.right ? "xl:hidden" : ""} scheduled={scheduled[m.id]} onSave={saveEdit} onAsk={send} onCopied={(t) => setToast({ message: t })} onSchedule={(id, cur) => setPendingSchedule({ id, st: cur })} />
                        )}
                      </>
                    ) : (
                      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                        <Markdown text={m.content} />
                        {m.sources?.length > 0 && (
                          <p className="mt-2 text-[11px] text-slate-500">Fuentes: {m.sources.slice(0, 4).map((s, i) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">{i ? ", " : ""}{s.title}</a>)}</p>
                        )}
                        <button onClick={async () => { try { await navigator.clipboard.writeText(m.content); setToast({ message: "Respuesta copiada" }); } catch { /* sin clipboard */ } }} className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"><Copy size={12} /> Copiar</button>
                      </div>
                    )}
                    {m.truncated && isLast && !sending && (
                      <button onClick={() => send("Continúa exactamente donde quedaste.")} className="flex items-center gap-2 rounded-lg border border-ambar/60 bg-ambar/10 px-3 py-2 text-xs font-bold text-ambar-dark hover:bg-ambar/20"><RotateCcw size={13} /> La respuesta se cortó · Reintentar</button>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex gap-3">
                <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ambar/20 text-ambar-dark"><Sparkles size={16} className="animate-pulse" /></span>
                <div className="min-w-0 flex-1 space-y-2">
                  {preview ? <p className="text-[14px] leading-relaxed text-slate-800">{preview}</p> : streamText ? <Markdown text={streamText} /> : null}
                  <p className="flex items-center gap-2 text-xs text-slate-500">
                    {status.includes("internet") ? <Globe size={13} className="animate-pulse text-blue-600" /> : <Loader2 size={13} className="animate-spin text-ambar-dark" />}
                    {status || (preview ? "Armando el guion…" : "Revisando tus datos…")}
                  </p>
                  {preview && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-xl skeleton-shimmer" />)}</div>}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          {error && <p className="px-5 pb-2 text-xs text-quemada">⚠️ {error}</p>}
        </section>

        {/* Tu copiloto (plegable) */}
        {!panels.right && (
          <aside className="hidden w-12 shrink-0 flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white py-3 shadow-sm xl:flex no-print">
            <button onClick={() => togglePanel("right")} title="Mostrar Tu copiloto" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><PanelRightOpen size={17} /></button>
            <span className="mt-1 h-px w-6 bg-slate-100" />
            {steps.map((s, i) => (
              <span key={s} title={s} className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-extrabold ${i < current ? "bg-sana text-white" : i === current ? "bg-ambar text-carbon" : "border border-slate-300 text-slate-400"}`}>{i < current ? <Check size={13} /> : i + 1}</span>
            ))}
            <span className="mt-auto" title="Nada se publica sin tu aprobación"><ShieldCheck size={16} className="text-sana" /></span>
          </aside>
        )}
        <aside className={`${panels.right ? "xl:flex" : ""} hidden min-h-0 w-[290px] shrink-0 flex-col gap-3 overflow-y-auto no-print`}>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-base font-extrabold text-slate-900">Tu copiloto</p>
              <button onClick={() => togglePanel("right")} title="Ocultar panel" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><PanelRightClose size={16} /></button>
            </div>
            <Stepper steps={steps} current={current} />
          </div>

          {lastWithScript && lastSt?.mode !== "guided_setup" ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Lightbulb size={16} className="text-ambar-dark" /> Por qué elegí esta fórmula</p>
              <ul className="mt-3 space-y-3">
                {rationale.map((r, i) => {
                  const I = rationaleIcons[i % rationaleIcons.length];
                  return <li key={r} className="flex gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><I size={15} /></span><p className="text-xs leading-snug text-slate-700">{r}</p></li>;
                })}
                {lastWithScript.structured.publishing?.reason && (
                  <li className="flex gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sana/10 text-sana"><Clock size={15} /></span><p className="text-xs leading-snug text-slate-700"><strong>{lastWithScript.structured.publishing.recommendedAt}.</strong> {lastWithScript.structured.publishing.reason}</p></li>
                )}
              </ul>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Lightbulb size={16} className="text-ambar-dark" /> Lo que ya sé de tu cuenta</p>
              <ul className="mt-3 space-y-2.5 text-xs text-slate-700">
                {[[Clapperboard, "Tema fuerte", knows.mejorTema], [Target, "Hook ganador", knows.mejorHook], [Users, "Audiencia principal", knows.audiencia], [Clock, "Mejor horario", knows.mejorHorario]].filter(([, , v]) => v).map(([I, k, v]) => (
                  <li key={k} className="flex items-center gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><I size={15} /></span><span><strong>{k}:</strong> {v}</span></li>
                ))}
              </ul>
            </div>
          )}

          {lastWithScript && lastSt?.mode !== "guided_setup" ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><MessageSquare size={16} className="text-ambar-dark" /> Puedes pedirme</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[[Scissors, "Más corto", "Hazlo más corto, sin perder el gancho."], [Flame, "Más polémico", "Hazlo más polémico, sin inventar hechos."], [FileText, "Añadir fuentes", "Verifica los hechos del guion en internet y añade las fuentes."], [SlidersHorizontal, "Cambiar el tono", "Cambia el tono a uno más cercano y conversacional."]].map(([I, l, msg]) => (
                  <button key={l} disabled={sending} onClick={() => { if (l === "Añadir fuentes" && !web) toggleWeb(); send(msg); }} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-left text-xs font-bold text-slate-800 hover:border-ambar hover:bg-ambar/5 disabled:opacity-50"><I size={14} className="text-ambar-dark" /> {l}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Rocket size={16} className="text-ambar-dark" /> Así te acompañaré</p>
              <ol className="mt-3 space-y-2.5">
                {[["Confirmamos la intención", "Objetivo, formato y tono."], ["Te entrego el guion por segundos", "Con lo que dices, qué mostrar y textos."], ["Ajustamos cada bloque", "Tú me dices qué cambiar."], ["Lo enviamos al Planificador", "Solo cuando lo confirmes."]].map(([t, d], i) => (
                  <li key={t} className="flex gap-2.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-extrabold text-slate-600">{i + 1}</span><span className="text-xs"><strong className="text-slate-900">{t}</strong><span className="block text-slate-500">{d}</span></span></li>
                ))}
              </ol>
            </div>
          )}

          <p className="flex items-center gap-2 rounded-2xl border border-sana/30 bg-sana/5 px-4 py-3 text-xs font-semibold text-slate-700"><ShieldCheck size={16} className="text-sana" /> Nada se publica sin tu aprobación.</p>
        </aside>
      </div>

      {/* Compositor */}
      <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm no-print">
        {(suggestions.length ? suggestions.map((s) => [s, s]) : quick).map(([label, msg], i) => (
          <button key={label} onClick={() => send(msg)} disabled={sending} title={msg} className="max-w-[260px] truncate rounded-full border border-slate-200 bg-marfil/60 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-ambar hover:bg-ambar/10 disabled:opacity-50">
            {suggestions.length && i === 0 ? "Tab · " : ""}{label}
          </button>
        ))}
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          rows={Math.min(4, Math.max(1, input.split("\n").length))}
          placeholder={lastWithScript ? "Escribe un ajuste o pide el siguiente paso…" : lastSt?.mode === "guided_setup" ? "Escribe una preferencia o continúa con la recomendación…" : "Cuéntame qué quieres crear…"}
          className="min-h-[44px] min-w-[240px] flex-1 resize-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-ambar focus:outline-none"
        />
        <button onClick={() => send()} disabled={sending || !input.trim()} className="shrink-0 rounded-xl bg-ambar p-3 text-carbon transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40" title="Enviar">
          {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
        </button>
      </div>

      {pendingSchedule && <ScheduleConfirm pending={pendingSchedule} onCancel={() => setPendingSchedule(null)} onConfirm={confirmSchedule} />}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
