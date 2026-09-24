// Pestaña "Plan de acción": convierte el diagnóstico en pasos. Acciones
// priorizadas con subtareas y notas, el siguiente hito del Planificador,
// reparto del esfuerzo, qué mantener/evitar y una idea sin explotar.
// El avance (hecha / en marcha / subtareas) vive en el navegador.
import { useEffect, useMemo, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Target, ListChecks, Calendar, Play, ChevronDown, ChevronUp, MoreHorizontal, ArrowRight, ArrowUpRight, CheckCircle2, Lightbulb, Sparkles, BarChart3, Users, Bookmark, Flag, Info, SlidersHorizontal, Repeat, Ban, CalendarDays } from "lucide-react";
import { usePlanState } from "../../lib/planState.js";
import { effortDistribution, WHEN } from "../../lib/derived.js";
import { isAutoEnabled, setAutoEnabled } from "../../lib/aiSchedule.js";
import Emphasis from "./Emphasis.jsx";
import { tx, locale } from "../../lib/i18n.js";

const PRIORITY = {
  alta: { get label() { return tx("Prioridad alta", "High priority"); }, chip: "bg-quemada/15 text-quemada" },
  media: { get label() { return tx("Prioridad media", "Medium priority"); }, chip: "bg-ambar/20 text-ambar-dark" },
  baja: { get label() { return tx("Prioridad baja", "Low priority"); }, chip: "bg-blue-50 text-blue-700" },
};
const FILTERS = () => [["todas", tx("Todas", "All")], ["semana", tx("Esta semana", "This week")], ["proximas", tx("Próximas", "Upcoming")], ["despues", tx("Después", "Later")]];
// Etiquetas de WHEN (derived.js) traducidas por su clave de filtro.
const WHEN_LABEL = () => ({ semana: tx("Esta semana", "This week"), proximas: tx("Próximas 2 semanas", "Next 2 weeks"), despues: tx("Después", "Later") });

function ActionRow({ i, r, plan, open, onToggle, initial, onAddToPlanner, onEvidence, onMenu, names, postsById }) {
  const status = plan.statusOf(i);
  const done = status === "hecha";
  const p = PRIORITY[r.prioridad] || PRIORITY.baja;
  const when = WHEN[r.prioridad] || WHEN.baja;
  const subs = r.comoHacerlo || [];
  const subsDone = subs.filter((_, j) => plan.subDone(i, j)).length;
  return (
    <li className={`rounded-xl border transition ${open ? "border-slate-300 bg-white shadow-sm" : "border-slate-200 bg-white"} ${done ? "opacity-70" : ""}`}>
      <div className="flex items-center gap-3 px-3 py-3">
        <button onClick={() => plan.toggleDone(i)} className="shrink-0 no-print" aria-label={done ? tx("Marcar pendiente", "Mark as pending") : tx("Marcar hecha", "Mark as done")}>
          {done ? <CheckCircle2 size={22} className="text-sana" /> : <span className="block h-5 w-5 rounded-md border-2 border-slate-300 hover:border-slate-500" />}
        </button>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-extrabold text-slate-700">{i + 1}</span>
        <span className={`hidden shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase sm:inline ${p.chip}`}>{p.label}</span>
        <span className="hidden shrink-0 items-center gap-1 text-xs text-slate-500 md:flex"><Calendar size={12} /> {WHEN_LABEL()[when.filter] || when.label}</span>
        <button onClick={onToggle} className="min-w-0 flex-1 text-left">
          <span className={`block truncate text-[15px] font-extrabold ${done ? "text-slate-500 line-through" : "text-slate-900"}`}>{r.accion}</span>
          {open && r.ejemplo && <span className="block truncate text-xs text-slate-500">{r.ejemplo}</span>}
          {status === "en_marcha" && !done && <span className="mt-0.5 inline-block rounded-md bg-ambar/20 px-1.5 text-[10px] font-extrabold uppercase text-ambar-dark">{tx("En marcha", "In progress")}</span>}
        </button>
        <span className="hidden shrink-0 items-center gap-1 rounded-md bg-sana/10 px-2 py-1 text-xs font-bold text-sana lg:flex"><ArrowUpRight size={12} /> {r.impactoEsperado}</span>
        <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-extrabold text-slate-700 sm:flex">{initial}</span>
        <button onClick={onToggle} className="shrink-0 text-slate-500 no-print">{open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>
        <button onClick={onMenu} className="shrink-0 text-slate-500 no-print" aria-label={tx("Más", "More")}><MoreHorizontal size={18} /></button>
      </div>

      {open && (
        <div className="border-t border-slate-100 px-3 pb-3 pt-3">
          <div className="grid gap-4 rounded-xl bg-marfil/70 p-4 md:grid-cols-2">
            <div>
              <p className="text-sm font-bold text-slate-900">{tx("Subtareas", "Subtasks")} ({subsDone}/{subs.length})</p>
              {subs.length ? (
                <ul className="mt-1.5 space-y-1.5">
                  {subs.map((s, j) => {
                    const d = plan.subDone(i, j);
                    return (
                      <li key={s}>
                        <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
                          <input type="checkbox" checked={d} onChange={() => plan.toggleSub(i, j)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#E8A33D]" />
                          <span className={d ? "text-slate-400 line-through" : ""}>{s}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="mt-1 text-sm text-slate-500">{tx("Este análisis no trae pasos; vuelve a generar el análisis para tenerlos.", "This analysis has no steps; run the analysis again to get them.")}</p>}
            </div>
            <div className="md:border-l md:border-slate-200 md:pl-4">
              <p className="text-sm font-bold text-slate-900">{tx("Notas", "Notes")}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700"><Emphasis text={r.porQue} names={names} postsById={postsById} /></p>
              {r.ejemplo && <p className="mt-2 rounded-lg bg-white px-3 py-2 text-sm italic text-slate-700">“{r.ejemplo}”</p>}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 no-print">
            {!done && (
              <button onClick={() => plan.setStatus(i, status === "en_marcha" ? "hecha" : "en_marcha")} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95">
                <Play size={14} fill="currentColor" /> {status === "en_marcha" ? tx("Marcar como hecha", "Mark as done") : tx("Poner en marcha", "Start")}
              </button>
            )}
            <button onClick={() => onAddToPlanner(r)} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Calendar size={14} /> {tx("Añadir al calendario", "Add to calendar")}</button>
            <button onClick={onEvidence} className="flex items-center gap-1 px-2 text-sm font-bold text-blue-600 hover:underline">{tx("Ver evidencia", "See evidence")} <ArrowRight size={13} /></button>
          </div>
        </div>
      )}
    </li>
  );
}

function Donut({ data }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-28 w-28 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="count" innerRadius={38} outerRadius={54} paddingAngle={3} stroke="none" isAnimationActive>
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-extrabold text-slate-900">{total}</span>
          <span className="text-[10px] text-slate-500">{tx("acciones", "actions")}</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5">
        {data.map((d) => (
          <li key={d.name} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-slate-700"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} /><span className="truncate">{d.name}</span></span>
            <span className="font-extrabold text-slate-900">{d.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ActionPlanPage({ categorization, posts = [], username, igUserId, isDemo, onRun, view = "lista", planItems = [], onGoToPlanner, onGoToDiagnosis, onAddToPlanner, focusIndex }) {
  const names = useMemo(() => [...(categorization?.categorias || []).map((c) => c.nombre), ...(categorization?.hooks || []).map((h) => h.nombre)], [categorization]);
  const postsById = useMemo(() => Object.fromEntries(posts.map((p) => [p.id, p])), [posts]);
  const d = categorization?.diagnostico;
  const recs = useMemo(() => d?.recomendaciones || [], [d]);
  const plan = usePlanState(username, categorization?.generatedAt);
  const [filter, setFilter] = useState("todas");
  const [open, setOpen] = useState(() => (typeof focusIndex === "number" ? focusIndex : 0));
  const [showAll, setShowAll] = useState(false);
  const [keep, setKeep] = useState("mantener");
  const [auto, setAuto] = useState(() => isAutoEnabled(igUserId));
  const [sortByImpact, setSortByImpact] = useState(false);

  useEffect(() => {
    if (typeof focusIndex === "number") {
      setOpen(focusIndex);
      setShowAll(true);
      setTimeout(() => document.getElementById(`accion-${focusIndex}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    }
  }, [focusIndex]);

  if (!d) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center print-card">
        <ListChecks size={30} className="mx-auto text-ambar" />
        <p className="mt-3 text-lg font-extrabold text-slate-900">{tx("Tu plan de acción sale del análisis con IA", "Your action plan comes from the AI analysis")}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{tx("Genera el análisis y aquí verás, paso a paso, qué hacer para que la cuenta crezca.", "Run the analysis to see, step by step, what to do to grow your account.")}</p>
        {onRun && !isDemo && <button onClick={onRun} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon no-print"><Sparkles size={15} /> {tx("Generar análisis", "Run analysis")}</button>}
      </div>
    );
  }

  const doneCount = recs.filter((_, i) => plan.statusOf(i) === "hecha").length;
  const pct = recs.length ? Math.round((doneCount / recs.length) * 100) : 0;
  const initial = (username || "S").charAt(0).toUpperCase();
  const withIndex = recs.map((r, i) => ({ r, i }));
  const counts = { todas: recs.length, semana: 0, proximas: 0, despues: 0 };
  for (const { r } of withIndex) counts[(WHEN[r.prioridad] || WHEN.baja).filter] += 1;
  const PRIO_ORDER = { alta: 0, media: 1, baja: 2 };
  let visible = withIndex.filter(({ r }) => filter === "todas" || (WHEN[r.prioridad] || WHEN.baja).filter === filter);
  if (sortByImpact) visible = [...visible].sort((a, b) => PRIO_ORDER[a.r.prioridad] - PRIO_ORDER[b.r.prioridad]);
  const LIMIT = 5;
  const shown = showAll || view === "semana" ? visible : visible.slice(0, LIMIT);
  const nextPending = withIndex.find(({ i }) => plan.statusOf(i) !== "hecha");
  const effort = effortDistribution(categorization);
  const metas = d.proximoMes?.metas || [];
  const metaIcons = [BarChart3, Users, Bookmark, Flag];

  // Siguiente hito: la próxima pieza planeada en el Planificador.
  const today = new Date().toISOString().slice(0, 10);
  const hito = [...planItems].filter((it) => it.fecha && it.fecha >= today && it.estado !== "publicado" && it.estado !== "descartado").sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const hitoDate = hito ? new Date(hito.fecha + "T00:00:00") : null;

  const groups = view === "semana"
    ? Object.entries(WHEN_LABEL()).map(([k, l]) => ({ k, l, items: withIndex.filter(({ r }) => (WHEN[r.prioridad] || WHEN.baja).filter === k) }))
    : null;

  const renderRow = ({ r, i }) => (
    <div key={i} id={`accion-${i}`}>
      <ActionRow
        i={i} r={r} plan={plan} open={open === i} onToggle={() => setOpen(open === i ? null : i)} initial={initial}
        onAddToPlanner={onAddToPlanner} onEvidence={onGoToDiagnosis}
        onMenu={() => setOpen(open === i ? null : i)}
        names={names} postsById={postsById}
      />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Foco del mes */}
      <section className="rounded-2xl bg-carbon p-6 text-white shadow-sm print-card">
        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-marca text-ambar"><Target size={14} /> {tx("Tu foco del mes", "Your focus this month")}</p>
            <h1 className="mt-2 text-2xl font-extrabold leading-snug lg:text-[28px]">{d.proximoMes?.enfoque || d.veredicto}</h1>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {metas.slice(0, 3).map((m, i) => {
              const I = metaIcons[i % metaIcons.length];
              return (
                <div key={m} className="flex items-start gap-2 rounded-xl bg-white/8 p-3">
                  <I size={16} className="mt-0.5 shrink-0 text-ambar" />
                  <span className="text-sm font-semibold leading-snug text-white/90">{m}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <div className="min-w-[240px] flex-1">
            <p className="text-sm font-bold text-white/85">{tx(`${doneCount} de ${recs.length} acciones`, `${doneCount} of ${recs.length} actions`)} · {pct}%</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-ambar transition-[width] duration-700" style={{ width: `${Math.max(pct, 2)}%` }} />
            </div>
          </div>
          <p className="text-sm text-white/60">{pct === 100 ? tx("¡Plan completo! 🎉", "Plan complete! 🎉") : tx("Avanza paso a paso, tú puedes. 🚀", "One step at a time, you’ve got this. 🚀")}</p>
          <div className="flex gap-2 no-print">
            <button
              onClick={() => { if (nextPending) { setOpen(nextPending.i); setShowAll(true); setTimeout(() => document.getElementById(`accion-${nextPending.i}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 100); } }}
              disabled={!nextPending}
              className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 disabled:opacity-50"
            >
              <Play size={14} fill="currentColor" /> {tx("Empezar siguiente acción", "Start next action")}
            </button>
            <button onClick={onGoToPlanner} className="flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"><CalendarDays size={15} /> {tx("Programar semana", "Schedule week")}</button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.9fr_1fr]">
        {/* Acciones */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><ListChecks size={19} /> {tx("Acciones priorizadas", "Prioritized actions")}</h2>
          {view !== "semana" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 no-print">
              <div className="flex flex-wrap gap-2">
                {FILTERS().map(([k, l]) => (
                  <button key={k} onClick={() => setFilter(k)} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${filter === k ? "bg-carbon text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                    {l} <span className={`rounded-full px-1.5 text-[10px] ${filter === k ? "bg-white/20" : "bg-white"}`}>{counts[k]}</span>
                  </button>
                ))}
              </div>
              <button onClick={() => setSortByImpact((v) => !v)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${sortByImpact ? "border-carbon bg-carbon text-white" : "border-slate-300 text-slate-700"}`}>
                <SlidersHorizontal size={13} /> {sortByImpact ? tx("Por prioridad", "By priority") : tx("Ordenar / Filtrar", "Sort / Filter")}
              </button>
            </div>
          )}

          {groups ? (
            <div className="mt-4 space-y-5">
              {groups.map((g) => (
                <div key={g.k}>
                  <p className="mb-2 flex items-center gap-2 text-sm font-extrabold text-slate-800"><Calendar size={14} className="text-ambar-dark" /> {g.l} <span className="text-xs font-semibold text-slate-400">· {g.items.length}</span></p>
                  {g.items.length ? <ul className="space-y-2">{g.items.map(renderRow)}</ul> : <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">{tx("Nada programado aquí.", "Nothing scheduled here.")}</p>}
                </div>
              ))}
            </div>
          ) : (
            <>
              <ul className="mt-4 space-y-2">{shown.map(renderRow)}</ul>
              {visible.length > LIMIT && !showAll && (
                <button onClick={() => setShowAll(true)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-50 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 no-print">
                  + {tx(`Ver ${visible.length - LIMIT} acciones más`, `Show ${visible.length - LIMIT} more actions`)} <ChevronDown size={15} />
                </button>
              )}
            </>
          )}
        </section>

        {/* Columna derecha */}
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print-card">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><CalendarDays size={17} /> {tx("Siguiente hito", "Next milestone")}</h3>
              <button onClick={onGoToPlanner} className="text-xs font-bold text-blue-600 hover:underline no-print">{tx("Ver todos", "View all")}</button>
            </div>
            {hito ? (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-ambar/40 bg-ambar/10 p-3">
                <div className="flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <span className="w-full bg-quemada py-0.5 text-center text-[9px] font-extrabold uppercase text-white">{hitoDate.toLocaleDateString(locale(), { month: "short" }).replace(".", "")}</span>
                  <span className="py-1 text-xl font-extrabold text-slate-900">{hitoDate.getDate()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-slate-900">{hito.titulo}</p>
                  <p className="text-xs text-slate-500">{hitoDate.toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" })}{hito.hora ? ` · ${hito.hora}` : ""}</p>
                  <button onClick={onGoToPlanner} className="mt-1.5 flex items-center gap-1 rounded-md bg-ambar px-2.5 py-1 text-xs font-extrabold text-carbon no-print">{tx("Abrir en Planificador", "Open in Planner")} <ArrowRight size={12} /></button>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                {tx("No tienes piezas programadas.", "You have no scheduled posts.")}
                <button onClick={onGoToPlanner} className="ml-1 font-bold text-blue-600 hover:underline no-print">{tx("Programa la primera →", "Schedule your first →")}</button>
              </div>
            )}
          </section>

          {effort.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print-card">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Target size={17} /> {tx("Distribución del esfuerzo", "Effort breakdown")}</h3>
              <div className="mt-3"><Donut data={effort} /></div>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print-card">
            <div className="flex rounded-lg bg-slate-100 p-0.5 no-print">
              <button onClick={() => setKeep("mantener")} className={`flex-1 rounded-md py-1.5 text-sm font-bold ${keep === "mantener" ? "bg-sana/15 text-sana" : "text-slate-600"}`}>{tx("Mantener", "Keep")}</button>
              <button onClick={() => setKeep("evitar")} className={`flex-1 rounded-md py-1.5 text-sm font-bold ${keep === "evitar" ? "bg-quemada/15 text-quemada" : "text-slate-600"}`}>{tx("Evitar", "Avoid")}</button>
            </div>
            <ul className="mt-3 space-y-2">
              {(keep === "mantener" ? [...(d.patronesGanadores || []), ...(d.fortalezas || [])] : d.debilidades || []).slice(0, 4).map((f) => (
                <li key={f.titulo} className="flex items-start gap-2 text-sm text-slate-800">
                  {keep === "mantener" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-sana" /> : <Ban size={16} className="mt-0.5 shrink-0 text-quemada" />}
                  <span><span className="font-semibold">{f.titulo}</span><span className="block text-xs text-slate-500"><Emphasis text={f.detalle} names={names} postsById={postsById} /></span></span>
                </li>
              ))}
            </ul>
          </section>

          {d.oportunidades?.[0] && (
            <section className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 print-card">
              <p className="flex items-center gap-1.5 text-xs font-bold text-blue-700"><Lightbulb size={14} /> {tx("Idea sin explotar", "Untapped idea")}</p>
              <p className="mt-1 text-sm font-extrabold text-slate-900">{d.oportunidades[0].titulo}</p>
              <p className="mt-0.5 text-xs text-slate-600">{d.oportunidades[0].detalle}</p>
              <button onClick={() => onAddToPlanner({ accion: d.oportunidades[0].titulo, porQue: d.oportunidades[0].detalle })} className="mt-2 flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline no-print">{tx("Convertir en acción", "Turn into action")} <ArrowRight size={12} /></button>
            </section>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm shadow-sm no-print">
        <p className="flex items-center gap-2 text-slate-600"><Sparkles size={15} className="text-ambar-dark" /> {tx("La IA actualizará el impacto esperado a medida que completes acciones y publiques contenido.", "AI will update the expected impact as you complete actions and publish content.")}</p>
        <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
          {tx("Seguimiento automático", "Auto tracking")}
          <button
            role="switch" aria-checked={auto}
            onClick={() => { setAuto(!auto); setAutoEnabled(igUserId, !auto); }}
            className={`relative h-6 w-11 rounded-full transition ${auto ? "bg-sana" : "bg-slate-300"}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${auto ? "left-[22px]" : "left-0.5"}`} />
          </button>
          <span title={tx("El primer día de cada mes se transcriben tus videos nuevos y se genera el análisis solo.", "On the first day of each month, your new videos are transcribed and the analysis runs automatically.")}><Info size={14} className="text-slate-400" /></span>
        </label>
      </div>
    </div>
  );
}
