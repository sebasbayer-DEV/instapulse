// Chat de estrategia: conversacion con un estratega IA que conoce todos los
// datos reales de la cuenta. El usuario trae ideas y desarrollan juntos
// guiones, copys y hashtags con mayor probabilidad de funcionar.
import { useEffect, useRef, useState } from "react";
import { Send, Trash2, Copy, Check, Sparkles, CalendarPlus, Loader2 } from "lucide-react";
import { getChat, sendChat, resetChat, addChatMessageToPlan } from "../lib/api.js";

const SUGERENCIAS = [
  "💡 Tengo una idea: un Reel sobre mi último viaje. Ayúdame a desarrollarla.",
  "🎬 Escríbeme el guion de un Reel con mi mejor hook sobre el Mundial.",
  "✍️ Redáctame el copy y los hashtags para un post de vida personal.",
  "🔥 ¿Qué me conviene publicar esta semana y en qué formato?",
];

// Render minimo de markdown (negritas, títulos y listas) sin dependencias.
function Inline({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-bold text-slate-900">{p.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{p}</span>
    )
  );
}

function Markdown({ text }) {
  const blocks = [];
  let list = null;
  const flushList = (key) => {
    if (list?.length) {
      blocks.push(
        <ul key={`ul-${key}`} className="my-1 space-y-1 pl-4">
          {list.map((item, i) => (
            <li key={i} className="list-disc marker:text-slate-500"><Inline text={item} /></li>
          ))}
        </ul>
      );
    }
    list = null;
  };

  text.split("\n").forEach((line, i) => {
    const t = line.trim();
    if (/^#{1,4}\s/.test(t)) {
      flushList(i);
      blocks.push(<p key={i} className="mt-2 font-bold text-slate-900"><Inline text={t.replace(/^#{1,4}\s/, "")} /></p>);
    } else if (/^[-*•]\s/.test(t)) {
      (list ||= []).push(t.replace(/^[-*•]\s/, ""));
    } else if (/^\d+[.)]\s/.test(t)) {
      (list ||= []).push(t);
    } else if (t === "") {
      flushList(i);
    } else {
      flushList(i);
      blocks.push(<p key={i} className="my-1"><Inline text={t} /></p>);
    }
  });
  flushList("end");
  return <div className="text-sm leading-relaxed text-slate-700">{blocks}</div>;
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* sin permiso de clipboard */ }
  };
  return (
    <button onClick={copy} title="Copiar respuesta" className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-600">
      {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copiado" : "Copiar"}
    </button>
  );
}

// Agenda la idea desarrollada en esta respuesta directamente en el planificador.
function PlanButton({ messageId, onGoToPlanner }) {
  const [status, setStatus] = useState("idle"); // idle | loading | done | error
  const [item, setItem] = useState(null);
  const [already, setAlready] = useState(false);

  const add = async () => {
    if (status === "loading") return;
    setStatus("loading");
    try {
      const r = await addChatMessageToPlan(messageId);
      setItem(r.item);
      setAlready(!!r.alreadyScheduled);
      setStatus("done");
    } catch {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 2500);
    }
  };

  if (status === "done") {
    return (
      <span className="flex items-center gap-1 text-[11px] text-sana">
        <Check size={12} /> {already ? "Ya estaba en el plan" : "En el plan"}: {item?.titulo}
        {item?.dia ? ` (${item.dia}${item.hora ? ` ${item.hora}` : ""})` : ""}
        {onGoToPlanner && (
          <button onClick={onGoToPlanner} className="ml-1 underline hover:text-slate-900">ver</button>
        )}
      </span>
    );
  }
  return (
    <button
      onClick={add}
      title="Agendar esta idea en el planificador"
      className={`flex items-center gap-1 text-[11px] ${status === "error" ? "text-quemada" : "text-slate-500 hover:text-accent-light"}`}
    >
      {status === "loading" ? <Loader2 size={12} className="animate-spin" /> : <CalendarPlus size={12} />}
      {status === "loading" ? "Agendando…" : status === "error" ? "Error, reintenta" : "Al planificador"}
    </button>
  );
}

export default function StrategyChat({ demo, onGoToPlanner }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [streamText, setStreamText] = useState(""); // respuesta parcial mientras llega el stream
  const [error, setError] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!demo) getChat().then(setMessages).catch(() => {});
  }, [demo]);

  // Auto-scroll al último mensaje (también mientras llega el stream).
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending, streamText]);

  if (demo) {
    return (
      <p className="text-slate-600">
        El chat de estrategia trabaja con los datos reales de tu cuenta (categorías, hooks, hashtags, horarios y audiencia);
        sal del modo demo para usarlo. Podrás traer tus ideas de contenido y desarrollar juntos guiones, copys y hashtags
        con mayor probabilidad de funcionar.
      </p>
    );
  }

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setError(null);
    setInput("");
    setSending(true);
    setStreamText("");
    // Muestra el mensaje del usuario de inmediato (optimista).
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

  const clear = async () => {
    if (!window.confirm("¿Borrar toda la conversación?")) return;
    setMessages(await resetChat());
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="flex h-[calc(100vh-14rem)] min-h-[420px] flex-col">
      {/* Mensajes */}
      <div className="flex-1 space-y-4 overflow-y-auto pr-1">
        {messages.length === 0 && !sending && (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent-light">
              <Sparkles size={22} />
            </div>
            <div>
              <p className="font-semibold text-slate-900">Tu estratega de contenido</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                Conoce tus categorías, hooks, hashtags, horarios y audiencia reales. Tráeme una idea y la
                convertimos en guion, copy y hashtags con la mayor probabilidad de funcionar.
              </p>
            </div>
            <div className="flex max-w-xl flex-wrap justify-center gap-2">
              {SUGERENCIAS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-full border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs text-slate-600 transition hover:border-accent/50 hover:text-slate-900"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
                m.role === "user"
                  ? "rounded-br-md bg-accent/20 text-slate-800"
                  : "rounded-bl-md border border-slate-200 bg-slate-100"
              }`}
            >
              {m.role === "user" ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</p>
              ) : (
                <>
                  <Markdown text={m.content} />
                  <div className="no-print mt-1 flex flex-wrap items-center gap-3">
                    <CopyButton text={m.content} />
                    <PlanButton messageId={m.id} onGoToPlanner={onGoToPlanner} />
                  </div>
                </>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-slate-200 bg-slate-100 px-4 py-3">
              {streamText ? (
                <Markdown text={streamText} />
              ) : (
                <span className="flex gap-1">
                  {[0, 150, 300].map((d) => (
                    <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500" style={{ animationDelay: `${d}ms` }} />
                  ))}
                </span>
              )}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && <p className="mt-2 text-xs text-quemada">⚠️ {error}</p>}

      {/* Input */}
      <div className="no-print mt-3 flex items-end gap-2 border-t border-slate-200 pt-3">
        {messages.length > 0 && (
          <button onClick={clear} title="Borrar conversación" className="shrink-0 rounded-lg border border-slate-200 p-2.5 text-slate-500 transition hover:border-quemada/40 hover:text-quemada">
            <Trash2 size={16} />
          </button>
        )}
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          rows={Math.min(4, Math.max(1, input.split("\n").length))}
          placeholder="Cuéntame tu idea de contenido… (Enter para enviar, Shift+Enter salto de línea)"
          className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-accent/60 focus:outline-none"
        />
        <button
          onClick={() => send()}
          disabled={sending || !input.trim()}
          className="shrink-0 rounded-xl bg-accent p-2.5 text-white transition hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-40"
          title="Enviar"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
