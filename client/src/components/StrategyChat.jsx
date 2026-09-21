// Chat de estrategia: conversación natural con un estratega IA que conoce
// todo lo que la app sabe de la cuenta y puede buscar en internet. Guarda
// varias conversaciones, sugiere mensajes mientras escribes, muestra las
// fuentes cuando investigó y ofrece agendar en el Planificador cuando la
// respuesta trae un guion. Las páginas mandan aquí sus botones de "crear".
import { useEffect, useMemo, useRef, useState } from "react";
import { Send, Trash2, Copy, Check, Sparkles, CalendarPlus, Loader2, ArrowRight, Brain, Target, Users, MessageCircle, FlaskConical, ListChecks, Plus, MessageSquare, Pencil, X, Globe, PanelLeftClose, PanelLeftOpen, RotateCcw } from "lucide-react";
import { getChat, sendChat, resetChat, addChatMessageToPlan, newConversation, renameConversation, deleteConversation } from "../lib/api.js";
import { timeAgo } from "../lib/timeAgo.js";

// Render mínimo de markdown (negritas, enlaces, títulos y listas) sin dependencias.
function Inline({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)]+)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={i} className="font-extrabold text-slate-900">{p.slice(2, -2)}</strong>;
    const md = p.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (md) return <a key={i} href={md[2]} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 underline decoration-blue-300 hover:decoration-blue-600">{md[1]}</a>;
    if (/^https?:\/\//.test(p)) return <a key={i} href={p} target="_blank" rel="noreferrer" className="break-all text-blue-600 underline">{p.replace(/^https?:\/\//, "").slice(0, 60)}</a>;
    return <span key={i}>{p}</span>;
  });
}

function Markdown({ text }) {
  const blocks = [];
  let list = null;
  const flushList = (key) => {
    if (list?.length) {
      blocks.push(
        <ul key={`ul-${key}`} className="my-1.5 space-y-1 pl-4">
          {list.map((item, i) => <li key={i} className="list-disc marker:text-slate-400"><Inline text={item} /></li>)}
        </ul>
      );
    }
    list = null;
  };
  text.split("\n").forEach((line, i) => {
    const t = line.trim();
    if (/^#{1,4}\s/.test(t)) {
      flushList(i);
      blocks.push(<p key={i} className="mt-3 text-[15px] font-extrabold text-slate-900"><Inline text={t.replace(/^#{1,4}\s/, "")} /></p>);
    } else if (/^[-*•]\s/.test(t)) {
      (list ||= []).push(t.replace(/^[-*•]\s/, ""));
    } else if (/^\d+[.)]\s/.test(t)) {
      (list ||= []).push(t);
    } else if (t === "") {
      flushList(i);
    } else {
      flushList(i);
      blocks.push(<p key={i} className="my-1.5"><Inline text={t} /></p>);
    }
  });
  flushList("end");
  return <div className="text-[14px] leading-relaxed text-slate-700">{blocks}</div>;
}

const looksLikeContent = (t = "") => /\*\*\s*(gancho|guion|copy|hook)/i.test(t) || /gancho\s*\(0/i.test(t);

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* sin clipboard */ }
  };
  return (
    <button onClick={copy} className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800">
      {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copiado" : "Copiar"}
    </button>
  );
}

function PlanAction({ messageId, prominent, onGoToPlanner }) {
  const [status, setStatus] = useState("idle");
  const [item, setItem] = useState(null);
  const [already, setAlready] = useState(false);
  const add = async () => {
    if (status === "loading") return;
    setStatus("loading");
    try {
      const r = await addChatMessageToPlan(messageId);
      setItem(r.item); setAlready(!!r.alreadyScheduled); setStatus("done");
    } catch {
      setStatus("error"); setTimeout(() => setStatus("idle"), 2500);
    }
  };
  if (status === "done") {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-sana/40 bg-sana/10 px-3 py-2.5 text-sm no-print">
        <Check size={16} className="text-sana" />
        <span className="font-semibold text-slate-800">{already ? "Ya estaba en el Planificador" : "Agendado en el Planificador"}: {item?.titulo}{item?.fecha ? ` · ${item.fecha}${item.hora ? ` ${item.hora}` : ""}` : ""}</span>
        <button onClick={onGoToPlanner} className="ml-auto flex items-center gap-1 rounded-lg bg-carbon px-3 py-1.5 text-xs font-bold text-white">Abrir Planificador <ArrowRight size={12} /></button>
      </div>
    );
  }
  if (prominent) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-ambar/50 bg-ambar/10 px-3 py-2.5 no-print">
        <CalendarPlus size={18} className="text-ambar-dark" />
        <p className="min-w-0 flex-1 text-sm text-slate-800"><strong>¿Lo grabamos?</strong> Agenda esta pieza con su guion, copy y hashtags en tu Planificador.</p>
        <button onClick={add} disabled={status === "loading"} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95 disabled:opacity-60">
          {status === "loading" ? <Loader2 size={14} className="animate-spin" /> : <CalendarPlus size={14} />}
          {status === "loading" ? "Agendando…" : status === "error" ? "Error, reintenta" : "Agendar en el Planificador"}
        </button>
      </div>
    );
  }
  return (
    <button onClick={add} className={`flex items-center gap-1 text-[11px] font-semibold ${status === "error" ? "text-quemada" : "text-slate-500 hover:text-slate-800"}`}>
      {status === "loading" ? <Loader2 size={12} className="animate-spin" /> : <CalendarPlus size={12} />}
      {status === "loading" ? "Agendando…" : status === "error" ? "Error, reintenta" : "Al Planificador"}
    </button>
  );
}

function Sources({ sources }) {
  if (!sources?.length) return null;
  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600"><Globe size={12} /> Fuentes consultadas</p>
      <ul className="mt-1 space-y-0.5">
        {sources.slice(0, 6).map((src) => (
          <li key={src.url} className="truncate text-xs">
            <a href={src.url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">{src.title || src.url}</a>
            <span className="ml-1 text-slate-400">{(() => { try { return new URL(src.url).hostname.replace(/^www\./, ""); } catch { return ""; } })()}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Sugerencias mientras escribes: completan la idea con los datos de la cuenta.
function suggestFor(input, knows) {
  const q = input.trim().toLowerCase();
  const tema = knows.mejorTema;
  const hook = knows.mejorHook;
  const aud = knows.audiencia;
  const out = [];
  if (!q) return out;
  const add = (t) => { if (t && !out.includes(t) && out.length < 3) out.push(t); };
  if (/guion|reel|video|graba/.test(q)) {
    add(`${input.trim()} — usa mi mejor hook${hook ? ` (${hook})` : ""} y mi estructura ganadora.`);
    if (tema) add(`${input.trim()} sobre ${tema}, mi tema que mejor rinde.`);
    add(`${input.trim()} y dime cuándo publicarlo según mis mejores horarios.`);
  } else if (/copy|caption|texto|pie/.test(q)) {
    add(`${input.trim()} con la longitud y el llamado a la acción que mejor me rinden.`);
    add(`${input.trim()} en 3 versiones: corta, media y larga.`);
  } else if (/idea|qué publico|que publico|tema/.test(q)) {
    add(`${input.trim()} para esta semana, basadas en lo que mejor me funciona.`);
    if (aud) add(`${input.trim()} pensadas para ${aud}.`);
    add(`${input.trim()} que respondan lo que más pregunta mi audiencia.`);
  } else if (/hashtag/.test(q)) {
    add(`${input.trim()} mezclando los que mejor me rinden con los del tema.`);
  } else if (/por qué|porque|cómo va|como va|métrica|metrica|engagement|alcance/.test(q)) {
    add(`${input.trim()} — explícamelo en palabras simples, sin tecnicismos.`);
    add(`${input.trim()} y dime qué debería cambiar primero.`);
  } else if (q.length >= 12) {
    add(`${input.trim()} — investiga los datos en internet y cítame las fuentes.`);
    add(`${input.trim()} y conviértelo en un guion con mi mejor hook.`);
  }
  return out;
}

export default function StrategyChat({ demo, onGoToPlanner, prefill, onPrefillConsumed, knows = {} }) {
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [panel, setPanel] = useState(true);
  const [renaming, setRenaming] = useState(null);
  const [renameText, setRenameText] = useState("");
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
  }, [messages, sending, streamText]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setError(null);
    setInput("");
    setSending(true);
    setStreamText("");
    setStatus("");
    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: "user", content }]);
    try {
      const r = await sendChat(content, (delta) => { setStatus(""); setStreamText((t) => t + delta); }, { conversationId: activeId, onStatus: setStatus });
      setMessages(r.messages);
      if (r.conversationId) setActiveId(r.conversationId);
      // Refresca títulos/fechas de la lista.
      getChat(r.conversationId).then((c) => setConversations(c.conversations || [])).catch(() => {});
    } catch (e) {
      setError(e.message);
      // Recupera lo que alcanzó a llegar (el servidor lo guarda como truncado).
      getChat(activeId).then(applyChat).catch(() => {});
    } finally {
      setSending(false);
      setStreamText("");
      setStatus("");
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
        <p className="mt-3 text-lg font-extrabold text-slate-900">Tu estratega trabaja con datos reales</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Sal del modo demo para conversar con él: conoce tu diagnóstico, tu fórmula, tu audiencia y tus comentarios, busca en internet y convierte cualquier idea en guion, copy y hashtags.</p>
      </section>
    );
  }

  const openConversation = async (id) => {
    if (id === activeId || sending) return;
    applyChat(await getChat(id));
  };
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
  const saveRename = async (id) => {
    const r = await renameConversation(id, renameText);
    setConversations(r.conversations || []);
    setRenaming(null);
  };
  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
    if (e.key === "Tab" && suggestions[0]) { e.preventDefault(); setInput(suggestions[0]); }
  };

  const chips = [
    knows.temas ? { icon: Target, label: `${knows.temas} temas · ${knows.hooks} hooks` } : null,
    knows.diagnostico ? { icon: Brain, label: "Diagnóstico y plan" } : null,
    knows.formula ? { icon: FlaskConical, label: "Fórmula y experimentos" } : null,
    knows.audienciaOk ? { icon: Users, label: "Audiencia" } : null,
    knows.comentarios ? { icon: MessageCircle, label: "Comentarios" } : null,
    knows.plan ? { icon: ListChecks, label: `${knows.plan} piezas en el plan` } : null,
    { icon: Globe, label: "Busca en internet" },
  ].filter(Boolean);

  const starters = [
    knows.focoMes ? `Quiero avanzar en mi foco del mes: ${knows.focoMes}. ¿Por dónde empiezo esta semana?` : "¿Qué me conviene publicar esta semana y en qué formato?",
    knows.mejorTema ? `Escríbeme el guion de un Reel sobre ${knows.mejorTema} con mi mejor hook.` : "Escríbeme el guion de un Reel con mi mejor hook.",
    "Explícame en palabras simples cómo va mi cuenta y qué debería cambiar.",
    knows.pregunta ? `Mi audiencia pregunta "${knows.pregunta}". Hazme un Reel que lo responda.` : "Investiga una historia real y conviértela en un guion con fuentes.",
  ];

  const last = messages[messages.length - 1];

  return (
    <section className="flex h-[calc(100vh-11rem)] min-h-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print-card">
      {/* Conversaciones guardadas */}
      {panel && (
        <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-100 bg-marfil/40 md:flex no-print">
          <div className="flex items-center justify-between px-3 py-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Chats</p>
            <button onClick={startNew} className="flex items-center gap-1 rounded-lg bg-carbon px-2.5 py-1.5 text-xs font-bold text-white hover:bg-accent-dark"><Plus size={13} /> Nuevo</button>
          </div>
          <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
            {conversations.length === 0 && <li className="px-2 py-3 text-xs text-slate-500">Tus conversaciones quedan guardadas aquí.</li>}
            {conversations.map((c) => (
              <li key={c.id} className={`group rounded-lg ${c.id === activeId ? "bg-white shadow-sm ring-1 ring-slate-200" : "hover:bg-white/70"}`}>
                {renaming === c.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); saveRename(c.id); }} className="flex items-center gap-1 p-1.5">
                    <input autoFocus value={renameText} onChange={(e) => setRenameText(e.target.value)} className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs" />
                    <button type="submit" className="text-sana"><Check size={14} /></button>
                    <button type="button" onClick={() => setRenaming(null)} className="text-slate-400"><X size={14} /></button>
                  </form>
                ) : (
                  <div className="flex items-start gap-2 px-2.5 py-2">
                    <button onClick={() => openConversation(c.id)} className="min-w-0 flex-1 text-left">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800"><MessageSquare size={12} className="shrink-0 text-slate-400" /><span className="truncate">{c.title}</span></span>
                      <span className="mt-0.5 block text-[10px] text-slate-400">{c.count ? `${Math.ceil(c.count / 2)} turnos · ` : ""}{c.updatedAt ? timeAgo(c.updatedAt) : ""}</span>
                    </button>
                    <span className="flex shrink-0 gap-1 opacity-0 group-hover:opacity-100">
                      <button onClick={() => { setRenaming(c.id); setRenameText(c.title); }} title="Renombrar" className="text-slate-400 hover:text-slate-700"><Pencil size={12} /></button>
                      <button onClick={() => removeConversation(c.id)} title="Borrar" className="text-slate-400 hover:text-quemada"><Trash2 size={12} /></button>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Cabecera */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
          <button onClick={() => setPanel((v) => !v)} className="hidden rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 md:flex no-print" title={panel ? "Ocultar chats" : "Ver chats"}>
            {panel ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
          </button>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ambar/20 text-ambar-dark"><Sparkles size={16} /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold text-slate-900">{conversations.find((c) => c.id === activeId)?.title || "Tu estratega de contenido"}</p>
            <p className="text-[11px] text-slate-500">Pregunta, pide guiones o ideas. Usa tus datos y, si hace falta, busca en internet.</p>
          </div>
          <div className="hidden flex-wrap justify-end gap-1.5 xl:flex">
            {chips.map((c) => (
              <span key={c.label} className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600"><c.icon size={11} /> {c.label}</span>
            ))}
          </div>
          {messages.length > 0 && (
            <button onClick={async () => { if (window.confirm("¿Vaciar esta conversación?")) applyChat(await resetChat()); }} title="Vaciar conversación" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-quemada/40 hover:text-quemada no-print"><Trash2 size={15} /></button>
          )}
        </div>

        {/* Mensajes */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 md:px-5">
          {messages.length === 0 && !sending && (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-carbon text-ambar"><Sparkles size={26} /></span>
              <div>
                <p className="text-lg font-extrabold text-slate-900">¿Qué creamos hoy?</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Pregúntame por tus métricas, tráeme una idea o pídeme un guion. Sé qué te funciona, quién te sigue y qué dicen tus comentarios; y si el tema lo pide, investigo en internet y te cito las fuentes.</p>
              </div>
              <div className="grid max-w-2xl gap-2 sm:grid-cols-2">
                {starters.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-xl border border-slate-200 bg-marfil/60 px-3.5 py-2.5 text-left text-xs text-slate-700 transition hover:border-ambar hover:bg-ambar/10">{s}</button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, idx) => (
            <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "user" ? (
                <div className="max-w-[80%] rounded-2xl rounded-br-md bg-carbon px-4 py-2.5 text-white"><p className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</p></div>
              ) : (
                <div className="flex max-w-[88%] gap-3">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ambar/20 text-ambar-dark"><Sparkles size={13} /></span>
                  <div className="min-w-0 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <Markdown text={m.content} />
                    <Sources sources={m.sources} />
                    {m.truncated && idx === messages.length - 1 && !sending && (
                      <button onClick={() => send("Continúa exactamente donde quedaste, sin repetir lo anterior.")} className="mt-3 flex items-center gap-2 rounded-lg border border-ambar/60 bg-ambar/10 px-3 py-2 text-xs font-bold text-ambar-dark hover:bg-ambar/20 no-print">
                        <RotateCcw size={13} /> La respuesta se cortó · Continuar
                      </button>
                    )}
                    {looksLikeContent(m.content) && <PlanAction messageId={m.id} prominent onGoToPlanner={onGoToPlanner} />}
                    <div className="no-print mt-2 flex flex-wrap items-center gap-3">
                      <CopyButton text={m.content} />
                      {!looksLikeContent(m.content) && <PlanAction messageId={m.id} onGoToPlanner={onGoToPlanner} />}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="flex max-w-[88%] gap-3">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ambar/20 text-ambar-dark"><Sparkles size={13} /></span>
                <div className="rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
                  {streamText ? <Markdown text={streamText} /> : (
                    <span className="flex items-center gap-2 text-xs text-slate-500">
                      {status ? <Globe size={13} className="animate-pulse text-blue-600" /> : <span className="flex gap-1">{[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ambar" style={{ animationDelay: `${d}ms` }} />)}</span>}
                      {status || "Revisando tus datos…"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && <p className="px-5 text-xs text-quemada">⚠️ {error}</p>}

        {/* Sugerencias mientras escribes */}
        {suggestions.length > 0 && !sending && (
          <div className="flex flex-wrap gap-1.5 border-t border-slate-100 px-4 pt-2.5 no-print md:px-5">
            <span className="flex items-center text-[10px] font-bold uppercase tracking-wide text-slate-400">Sugerencias</span>
            {suggestions.map((sug, i) => (
              <button key={sug} onClick={() => send(sug)} className="max-w-full truncate rounded-full border border-slate-200 bg-marfil/60 px-3 py-1 text-[11px] text-slate-700 hover:border-ambar hover:bg-ambar/10" title={sug}>
                {i === 0 ? "Tab · " : ""}{sug}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="no-print flex items-end gap-2 px-4 py-3 md:px-5">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={Math.min(4, Math.max(1, input.split("\n").length))}
            placeholder="Escribe tu idea o pregunta… (Enter para enviar, Shift+Enter salto de línea)"
            className="min-h-[46px] flex-1 resize-none rounded-xl border border-slate-300 bg-marfil/40 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-ambar focus:outline-none"
          />
          <button onClick={() => send()} disabled={sending || !input.trim()} className="shrink-0 rounded-xl bg-ambar p-3 text-carbon transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40" title="Enviar">
            <Send size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
