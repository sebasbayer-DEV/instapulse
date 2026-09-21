// Chat de estrategia: conversación natural con un estratega IA que conoce
// todo lo que la app sabe de la cuenta (diagnóstico, fórmula, experimentos,
// audiencia, comentarios, plan). Las páginas mandan aquí sus botones de
// "crear" con un mensaje ya armado; cuando la respuesta trae un guion,
// se ofrece agendarlo en el Planificador.
import { useEffect, useRef, useState } from "react";
import { Send, Trash2, Copy, Check, Sparkles, CalendarPlus, Loader2, ArrowRight, Brain, Target, Users, MessageCircle, FlaskConical, ListChecks } from "lucide-react";
import { getChat, sendChat, resetChat, addChatMessageToPlan } from "../lib/api.js";

// Render mínimo de markdown (negritas, títulos y listas) sin dependencias.
function Inline({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? <strong key={i} className="font-extrabold text-slate-900">{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>
  );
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

// ¿La respuesta trae un guion o una pieza lista? Entonces se ofrece agendarla.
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

// Agenda la pieza desarrollada en esta respuesta en el Planificador.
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

export default function StrategyChat({ demo, onGoToPlanner, prefill, onPrefillConsumed, knows = {} }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const sentPrefill = useRef(null);

  useEffect(() => {
    if (demo) return;
    getChat().then((m) => { setMessages(m); setLoaded(true); }).catch(() => setLoaded(true));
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
    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: "user", content }]);
    try {
      const r = await sendChat(content, (delta) => setStreamText((t) => t + delta));
      setMessages(r.messages);
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
      setStreamText("");
      inputRef.current?.focus();
    }
  };

  // Mensaje que viene de otra página ("Crear guion con esta estructura"…):
  // se manda solo, una vez, cuando el historial ya cargó.
  useEffect(() => {
    if (!prefill || !loaded || demo || sentPrefill.current === prefill) return;
    sentPrefill.current = prefill;
    onPrefillConsumed?.();
    send(prefill);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill, loaded, demo]);

  if (demo) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm print-card">
        <Sparkles size={28} className="mx-auto text-ambar" />
        <p className="mt-3 text-lg font-extrabold text-slate-900">Tu estratega trabaja con datos reales</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Sal del modo demo para conversar con él: conoce tu diagnóstico, tu fórmula, tu audiencia y tus comentarios, y convierte cualquier idea en guion, copy y hashtags.</p>
      </section>
    );
  }

  const clear = async () => {
    if (!window.confirm("¿Borrar toda la conversación?")) return;
    setMessages(await resetChat());
  };
  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const chips = [
    knows.temas ? { icon: Target, label: `${knows.temas} temas · ${knows.hooks} hooks` } : null,
    knows.diagnostico ? { icon: Brain, label: "Diagnóstico y plan" } : null,
    knows.formula ? { icon: FlaskConical, label: "Fórmula y experimentos" } : null,
    knows.audiencia ? { icon: Users, label: "Audiencia" } : null,
    knows.comentarios ? { icon: MessageCircle, label: "Comentarios" } : null,
    knows.plan ? { icon: ListChecks, label: `${knows.plan} piezas en el plan` } : null,
  ].filter(Boolean);

  const suggestions = [
    knows.focoMes ? `Quiero avanzar en mi foco del mes: ${knows.focoMes}. ¿Por dónde empiezo esta semana?` : "¿Qué me conviene publicar esta semana y en qué formato?",
    knows.mejorTema ? `Escríbeme el guion de un Reel sobre ${knows.mejorTema} con mi mejor hook.` : "Escríbeme el guion de un Reel con mi mejor hook.",
    "Explícame en palabras simples cómo va mi cuenta y qué debería cambiar.",
    knows.pregunta ? `Mi audiencia pregunta "${knows.pregunta}". Hazme un Reel que lo responda.` : "Tengo una idea de video; ayúdame a desarrollarla.",
  ];

  return (
    <section className="flex h-[calc(100vh-11rem)] min-h-[520px] flex-col rounded-2xl border border-slate-200 bg-white shadow-sm print-card">
      {/* Cabecera: qué sabe */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ambar/20 text-ambar-dark"><Sparkles size={16} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-slate-900">Tu estratega de contenido</p>
          <p className="text-[11px] text-slate-500">Conversa como con un colega: pregunta, pide guiones o ideas. Todo se basa en tus datos.</p>
        </div>
        <div className="hidden flex-wrap justify-end gap-1.5 md:flex">
          {chips.map((c) => (
            <span key={c.label} className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600"><c.icon size={11} /> {c.label}</span>
          ))}
        </div>
        {messages.length > 0 && (
          <button onClick={clear} title="Borrar conversación" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-quemada/40 hover:text-quemada no-print"><Trash2 size={15} /></button>
        )}
      </div>

      {/* Mensajes */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.length === 0 && !sending && (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-carbon text-ambar"><Sparkles size={26} /></span>
            <div>
              <p className="text-lg font-extrabold text-slate-900">¿Qué creamos hoy?</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Pregúntame por tus métricas, tráeme una idea o pídeme un guion. Sé qué te funciona, quién te sigue y qué dicen tus comentarios.</p>
            </div>
            <div className="grid max-w-2xl gap-2 sm:grid-cols-2">
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-xl border border-slate-200 bg-marfil/60 px-3.5 py-2.5 text-left text-xs text-slate-700 transition hover:border-ambar hover:bg-ambar/10">{s}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "user" ? (
              <div className="max-w-[80%] rounded-2xl rounded-br-md bg-carbon px-4 py-2.5 text-white"><p className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</p></div>
            ) : (
              <div className="flex max-w-[88%] gap-3">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ambar/20 text-ambar-dark"><Sparkles size={13} /></span>
                <div className="min-w-0 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
                  <Markdown text={m.content} />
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
                    <span className="flex gap-1">{[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ambar" style={{ animationDelay: `${d}ms` }} />)}</span>
                    Revisando tus datos…
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && <p className="px-5 text-xs text-quemada">⚠️ {error}</p>}

      {/* Input */}
      <div className="no-print flex items-end gap-2 border-t border-slate-100 px-5 py-3">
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
    </section>
  );
}
