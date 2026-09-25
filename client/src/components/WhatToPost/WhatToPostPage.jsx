// "Qué publicar": la respuesta a "¿de qué hablo mañana?". Ideas amarradas al
// diagnóstico, a las tendencias de la semana y a la voz de la cuenta, cada
// una con su hook, el porqué (con los datos de la cuenta) y el guion
// completo a un clic (server/src/lib/whatToPost.js).
import { useEffect, useRef, useState } from "react";
import { Lightbulb, Sparkles, Loader2, Square, TrendingUp, Repeat, LifeBuoy, PenLine, CalendarPlus, Check, ChevronDown, Lock, Copy, Flame } from "lucide-react";
import { getWhatToPost, generateWhatToPost, writeIdeaScript, ideaToPlanner } from "../../lib/api.js";
import { openUpgrade } from "../../lib/upgrade.js";
import { tx } from "../../lib/i18n.js";
import { VideoLink } from "../Home/Spikes.jsx";
import { fmtK } from "../../lib/derived.js";

const ORIGIN = () => ({
  formula: { label: tx("Tu fórmula", "Your formula"), icon: Repeat, cls: "bg-sana/15 text-sana" },
  tendencia: { label: tx("En tendencia", "Trending"), icon: TrendingUp, cls: "bg-ambar/20 text-ambar-dark" },
  rescate: { label: tx("Rescate", "Comeback"), icon: LifeBuoy, cls: "bg-blue-50 text-blue-600" },
});

const timeAgo = (iso) => {
  const d = Math.round((Date.now() - Date.parse(iso)) / 86400000);
  return d <= 0 ? tx("hoy", "today") : d === 1 ? tx("ayer", "yesterday") : tx(`hace ${d} días`, `${d} days ago`);
};

function ScriptBlock({ guion }) {
  const [copied, setCopied] = useState(false);
  const text = [guion.hook, guion.desarrollo, guion.cierre, guion.cta].filter(Boolean).join("\n\n");
  const copy = () => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  const part = (label, body) =>
    body ? (
      <div>
        <p className="text-[10px] font-extrabold uppercase tracking-wide text-ambar-dark">{label}</p>
        <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">{body}</p>
      </div>
    ) : null;
  return (
    <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-marfil p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-slate-900">{guion.titulo}</p>
        <span className="flex items-center gap-2">
          {guion.duracionObjetivo && <span className="text-xs font-semibold text-slate-500">{guion.duracionObjetivo}</span>}
          <button onClick={copy} className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? tx("Copiado", "Copied") : tx("Copiar guion", "Copy script")}
          </button>
        </span>
      </div>
      {part("Hook", guion.hook)}
      {part(tx("Desarrollo", "Body"), guion.desarrollo)}
      {part(tx("Cierre", "Closing"), guion.cierre)}
      {part(tx("Llamado a la acción", "Call to action"), guion.cta)}
      {(guion.copy || guion.hashtags) && (
        <div className="border-t border-slate-200 pt-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500">{tx("Copy del post", "Post copy")}</p>
          <p className="whitespace-pre-line text-sm text-slate-700">{guion.copy}</p>
          {guion.hashtags && <p className="mt-1 text-xs font-semibold text-accent">{guion.hashtags}</p>}
        </div>
      )}
    </div>
  );
}

function IdeaCard({ idea, byId, isPro, onScript, onPlanner }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null); // "script" | "planner"
  const [error, setError] = useState(null);
  const o = ORIGIN()[idea.origen] || ORIGIN().formula;
  const Icon = o.icon;
  const evidence = (idea.evidenciaPostIds || []).map((id) => byId[id]).filter(Boolean).slice(0, 3);

  const run = async (kind, fn) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
      if (kind === "script") setOpen(true);
    } catch (e) {
      if (e.type === "plan_pro") openUpgrade(tx("Los guiones completos son parte de Pro.", "Full scripts are part of Pro."));
      else setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${o.cls}`}>
          <Icon size={12} /> {o.label}
        </span>
        <span className="text-xs font-semibold text-slate-500">{idea.tema} · {idea.formato} · ~{idea.duracionSeg} s</span>
      </div>
      <h3 className="mt-2 text-lg font-extrabold leading-snug text-slate-900">{idea.titulo}</h3>
      <p className="mt-2 rounded-lg border-l-4 border-ambar bg-ambar/5 px-3 py-2 text-sm font-semibold italic text-slate-800">“{idea.hook}”</p>
      <p className="mt-2 text-sm text-slate-600"><b className="text-slate-800">{tx("Por qué: ", "Why: ")}</b>{idea.porQue}</p>
      {idea.tendencia && (
        <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-ambar-dark"><Flame size={12} /> {tx("Tendencia: ", "Trend: ")}{idea.tendencia}</p>
      )}
      {evidence.length > 0 && (
        <p className="mt-1.5 text-xs text-slate-500">
          {tx("Basado en ", "Based on ")}
          {evidence.map((p, i) => (
            <span key={p.id}>{i > 0 && ", "}<VideoLink post={p} /></span>
          ))}
        </p>
      )}

      {!idea.guion && (
        <button onClick={() => setOpen((v) => !v)} className="mt-2 flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800">
          <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} /> {tx("Qué debe cubrir", "What to cover")}
        </button>
      )}
      {open && !idea.guion && (
        <div className="mt-2 text-sm text-slate-700">
          <p>{idea.concepto}</p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
            {(idea.puntosClave || []).map((p) => <li key={p}>{p}</li>)}
          </ul>
        </div>
      )}
      {idea.guion && <ScriptBlock guion={idea.guion} />}

      {error && <p className="mt-2 rounded-lg bg-quemada/10 px-3 py-2 text-xs text-slate-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {!idea.guion && (
          <button
            onClick={() => (isPro ? run("script", () => onScript(idea.id)) : openUpgrade(tx("Los guiones completos son parte de Pro.", "Full scripts are part of Pro.")))}
            disabled={!!busy}
            className="flex items-center gap-1.5 rounded-lg bg-carbon px-3 py-2 text-sm font-bold text-white hover:bg-accent-dark disabled:opacity-50"
          >
            {busy === "script" ? <Loader2 size={14} className="animate-spin" /> : isPro ? <PenLine size={14} /> : <Lock size={14} />}
            {busy === "script" ? tx("Escribiendo con tu voz…", "Writing in your voice…") : tx("Escribir guion", "Write script")}
          </button>
        )}
        <button
          onClick={() => run("planner", () => onPlanner(idea.id))}
          disabled={!!busy || idea.enPlanificador}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          {idea.enPlanificador ? <Check size={14} className="text-sana" /> : busy === "planner" ? <Loader2 size={14} className="animate-spin" /> : <CalendarPlus size={14} />}
          {idea.enPlanificador ? tx("En el planificador", "In the planner") : tx("Al planificador", "To planner")}
        </button>
      </div>
    </article>
  );
}

export default function WhatToPostPage({ posts = [], isDemo, hasAnalysis, onRunAnalysis, onGoToPlanner }) {
  const [state, setState] = useState({ loading: true, data: null, trends: null, plan: null, error: null });
  const [generating, setGenerating] = useState(false);
  const [filter, setFilter] = useState("todas");
  const abort = useRef(null);
  const byId = Object.fromEntries(posts.map((p) => [p.id, p]));

  useEffect(() => {
    if (isDemo) return setState({ loading: false, data: null, trends: null, plan: null, error: null });
    getWhatToPost()
      .then((r) => setState({ loading: false, data: r.data, trends: r.trends, plan: r.plan, error: null }))
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  }, [isDemo]);

  const generate = async () => {
    const ac = new AbortController();
    abort.current = ac;
    setGenerating(true);
    setState((s) => ({ ...s, error: null }));
    try {
      const r = await generateWhatToPost({ signal: ac.signal });
      setState({ loading: false, data: r.data, trends: r.trends, plan: r.plan, error: null });
      setFilter("todas");
    } catch (e) {
      if (!ac.signal.aborted) setState((s) => ({ ...s, error: e.message }));
    } finally {
      setGenerating(false);
    }
  };

  const updateIdea = (idea) => setState((s) => ({ ...s, data: { ...s.data, ideas: s.data.ideas.map((i) => (i.id === idea.id ? { ...i, ...idea } : i)) } }));
  const onScript = async (id) => updateIdea(await writeIdeaScript(id));
  const onPlanner = async (id) => {
    await ideaToPlanner(id);
    updateIdea({ id, enPlanificador: true });
  };

  const { data, trends, plan } = state;
  const isPro = !plan?.enabled || plan?.tier === "pro";
  const ideas = (data?.ideas || []).filter((i) => filter === "todas" || i.origen === filter);
  const counts = (data?.ideas || []).reduce((acc, i) => ({ ...acc, [i.origen]: (acc[i.origen] || 0) + 1 }), {});

  if (isDemo) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <Lightbulb size={28} className="mx-auto text-ambar-dark" />
        <p className="mt-2 text-sm text-slate-600">{tx("Conecta tu Instagram para recibir ideas y guiones hechos con tus datos.", "Connect your Instagram to get ideas and scripts built from your data.")}</p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-2xl bg-carbon p-5 text-white shadow-sm sm:flex-row sm:items-center">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-ambar text-carbon"><Lightbulb size={24} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold leading-tight">{tx("¿De qué hablo en mis próximos videos?", "What should my next videos be about?")}</h2>
          <p className="text-sm text-white/70">
            {data
              ? `${data.resumen} · ${tx("ideas de", "ideas from")} ${timeAgo(data.generatedAt)}`
              : tx("Ideas con tu fórmula ganadora, lo que está en tendencia en tu nicho y tu forma de hablar.", "Ideas built on your winning formula, what's trending in your niche and the way you talk.")}
          </p>
        </div>
        {generating ? (
          <button onClick={() => abort.current?.abort()} className="flex shrink-0 items-center gap-2 rounded-xl border border-white/30 px-4 py-3 text-sm font-bold text-white hover:bg-white/10">
            <Loader2 size={16} className="animate-spin" /> {tx("Detener", "Stop")} <Square size={11} className="fill-current" />
          </button>
        ) : (
          <button
            onClick={hasAnalysis ? generate : onRunAnalysis}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-ambar px-4 py-3 text-sm font-extrabold text-carbon hover:brightness-95"
          >
            <Sparkles size={16} />
            {!hasAnalysis ? tx("Primero: generar análisis", "First: run analysis") : data ? tx("Nuevas ideas", "New ideas") : tx("Dame ideas", "Give me ideas")}
          </button>
        )}
      </section>

      {generating && (
        <p className="rounded-xl bg-ambar/10 px-4 py-3 text-sm text-slate-700">
          {isPro
            ? tx("Revisando tu diagnóstico, lo que está en tendencia esta semana y cómo hablas… suele tardar 1-2 minutos (la primera vez de la semana un poco más, porque busca tendencias).", "Reviewing your diagnosis, this week's trends and how you talk… usually takes 1-2 minutes (a bit longer the first time each week, while it looks for trends).")
            : tx("Revisando tu diagnóstico y cómo hablas… suele tardar 1-2 minutos.", "Reviewing your diagnosis and how you talk… usually takes 1-2 minutes.")}
        </p>
      )}
      {state.error && <p className="rounded-xl bg-quemada/10 px-4 py-3 text-sm text-slate-700">{state.error}</p>}

      {trends?.clusters?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <TrendingUp size={13} /> {tx(`Se está moviendo en tu nicho · ${timeAgo(trends.generatedAt)}`, `Moving in your niche · ${timeAgo(trends.generatedAt)}`)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {trends.clusters.slice(0, 6).map((c) => (
              <span key={c.nombre} className="rounded-full border border-slate-200 bg-marfil px-3 py-1 text-xs text-slate-700" title={c.descripcion}>
                <b>{c.nombre}</b> · {fmtK(c.totalViews)} {tx("vistas", "views")}
                {c.noExplotaEnEspanol && <span className="ml-1 font-bold text-ambar-dark">{tx("· poco en español", "· little in Spanish")}</span>}
              </span>
            ))}
          </div>
        </section>
      )}

      {data?.ideas?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[["todas", tx("Todas", "All"), data.ideas.length], ...Object.entries(ORIGIN()).map(([k, v]) => [k, v.label, counts[k] || 0])]
            .filter(([, , n]) => n > 0)
            .map(([k, label, n]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${filter === k ? "bg-carbon text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
                {label} · {n}
              </button>
            ))}
          <button onClick={onGoToPlanner} className="ml-auto text-xs font-bold text-accent hover:underline">{tx("Abrir planificador →", "Open planner →")}</button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {ideas.map((idea) => (
          <IdeaCard key={idea.id} idea={idea} byId={byId} isPro={isPro} onScript={onScript} onPlanner={onPlanner} />
        ))}
      </div>

      {data?.lockedIdeas > 0 && (
        <button
          onClick={() => openUpgrade(tx("Las ideas completas, con tendencias y guiones, son parte de Pro.", "The full set of ideas, with trends and scripts, is part of Pro."))}
          className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-ambar/70 bg-ambar/5 px-5 py-4 text-left hover:bg-ambar/10"
        >
          <Lock size={18} className="shrink-0 text-ambar-dark" />
          <span className="min-w-0 flex-1 text-sm text-slate-700">
            {tx(`${data.lockedIdeas} ideas más, las de tendencias de tu nicho y los guiones completos con tu voz.`, `${data.lockedIdeas} more ideas, the ones from trends in your niche, and full scripts in your voice.`)}
          </span>
          <span className="shrink-0 rounded-full bg-carbon px-3 py-1 text-xs font-extrabold text-ambar">{tx("Ver con Pro", "See with Pro")}</span>
        </button>
      )}

      {!state.loading && !data && !generating && (
        <p className="py-8 text-center text-sm text-slate-500">
          {hasAnalysis
            ? tx("Pulsa «Dame ideas» y en un par de minutos tienes tu lista.", "Press “Give me ideas” and you'll have your list in a couple of minutes.")
            : tx("Las ideas salen de lo que la IA aprende de tu cuenta: primero corre el análisis.", "Ideas come from what the AI learns about your account: run the analysis first.")}
        </p>
      )}
    </div>
  );
}
