// Pestaña "Diagnóstico IA": el hallazgo principal, las señales (fortalezas,
// frenos, patrones) con posts de evidencia, la tabla que explica el
// resultado, el foco del próximo mes y las 3 acciones inmediatas.
import { useMemo, useState } from "react";
import { Target, Lightbulb, Mic2, Users, BarChart3, AlertTriangle, Trophy, ArrowRight, ArrowUpRight, ArrowDownRight, Sparkles, ListChecks, Bookmark, Play, Layers, Flag } from "lucide-react";
import { findingMetric, signalFor, levelFor, fmtPct, thumbOf } from "../../lib/derived.js";
import Emphasis, { simplify } from "./Emphasis.jsx";
import { tx } from "../../lib/i18n.js";

// Decimal con coma en español, punto en inglés.
const dec1 = (n) => tx(n.toFixed(1).replace(".", ","), n.toFixed(1));
const PRIORITY_LABEL = () => ({ alta: tx("alta", "high"), media: tx("media", "medium"), baja: tx("baja", "low") });

// Métrica de un hallazgo dicha en palabras: cuánto engagement frente al
// promedio y a cuánta gente llega frente a un post típico.
function plainMetric(m, stats) {
  const avg = stats?.avgEngagementRate || 0;
  const times = avg > 0 ? m.er / avg : null;
  let vs = "";
  if (times != null) {
    if (times >= 1.9) vs = tx(`casi ${Math.round(times) === 2 ? "el doble" : `${Math.round(times)} veces`} tu promedio`, `almost ${Math.round(times) === 2 ? "double" : `${Math.round(times)}x`} your average`);
    else if (times >= 1.15) vs = tx(`${Math.round((times - 1) * 100)}% más que tu promedio`, `${Math.round((times - 1) * 100)}% above your average`);
    else if (times <= 0.85) vs = tx(`${Math.round((1 - times) * 100)}% menos que tu promedio`, `${Math.round((1 - times) * 100)}% below your average`);
    else vs = tx("igual que tu promedio", "same as your average");
  }
  const reach = m.ratio >= 1.15
    ? tx(`Llega a ${dec1(m.ratio)} veces más gente que tu publicación típica.`, `Reaches ${dec1(m.ratio)}x more people than your typical post.`)
    : m.ratio <= 0.85
      ? tx(`Llega a ${Math.round((1 - m.ratio) * 100)}% menos gente que tu publicación típica.`, `Reaches ${Math.round((1 - m.ratio) * 100)}% fewer people than your typical post.`)
      : tx("Llega a la misma gente que tu publicación típica.", "Reaches as many people as your typical post.");
  return { headline: `${fmtPct(m.er, 1)} ${tx("de engagement", "engagement")}${vs ? ` · ${vs}` : ""}`, reach };
}

// Fallback para análisis viejos sin enPalabrasSimples: el resumen en frases.
function splitSentences(text = "") {
  return text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/).map((t) => t.trim()).filter(Boolean);
}

const PRIORITY = { alta: "bg-quemada/15 text-quemada", media: "bg-ambar/20 text-ambar-dark", baja: "bg-slate-100 text-slate-600" };

function Thumb({ post, className = "h-[72px] w-[100px]" }) {
  const img = thumbOf(post);
  return (
    <a href={post?.permalink} target="_blank" rel="noreferrer" className={`relative shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-slate-700 to-slate-900 ${className}`}>
      {img && <img src={img} alt="" className="h-full w-full object-cover" loading="lazy" />}
      {post && (post.mediaProductType === "REELS" || post.mediaType === "VIDEO") && (
        <span className="absolute bottom-1 left-1 flex h-4 w-4 items-center justify-center rounded-full bg-white/90 text-carbon"><Play size={8} fill="currentColor" /></span>
      )}
    </a>
  );
}

function SignalColumn({ icon: Icon, tone, title, items, postsById, stats, positive, onExplore, names }) {
  // postsById también alimenta los chips de publicaciones dentro del detalle.
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className={`flex items-center gap-2 text-base font-extrabold ${tone}`}>
          <Icon size={18} /> {title} <span className="text-xs font-semibold text-slate-400">· {tx(`${items.length} señales`, `${items.length} signals`)}</span>
        </h3>
        <button onClick={onExplore} className="flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-carbon no-print">{tx("Explorar señales", "Explore signals")} <ArrowRight size={12} /></button>
      </div>
      <ul className="space-y-3">
        {items.slice(0, 3).map((f) => {
          const m = findingMetric(f, postsById, stats);
          const up = m ? m.up : positive;
          return (
            <li key={f.titulo} className="flex gap-3">
              <Thumb post={m?.first} />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-snug text-slate-900">{f.titulo}</p>
                {m && (() => {
                  const pm = plainMetric(m, stats);
                  return (
                    <>
                      <p className={`mt-0.5 flex items-center gap-1 text-[13px] font-extrabold ${up ? "text-sana" : "text-quemada"}`}>
                        {up ? <ArrowUpRight size={14} className="shrink-0" /> : <ArrowDownRight size={14} className="shrink-0" />}
                        {pm.headline}
                      </p>
                      <p className="text-[11px] text-slate-500">{pm.reach}</p>
                    </>
                  );
                })()}
                <p className="mt-1 text-xs leading-snug text-slate-600"><Emphasis text={f.detalle} names={names} postsById={postsById} /></p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EvidenceTable({ categorization, postsById, stats, deepContent, onPosts }) {
  const [tab, setTab] = useState("temas");
  const rows = useMemo(() => {
    const mk = (list, key) =>
      (list || []).map((c) => ({
        id: c.id || c.formato,
        nombre: c.nombre || c.formato,
        er: c.avgER,
        ratio: stats?.meanReach > 0 && c.avgReach != null ? c.avgReach / stats.meanReach : null,
        saves: c.avgSaves,
        lift: c.lift ?? (stats?.avgEngagementRate ? Math.round((c.avgER / stats.avgEngagementRate - 1) * 100) : 0),
        first: postsById[(c.postIds || [])[0]],
        key,
      }));
    return {
      temas: mk(categorization?.categorias, "t"),
      hooks: mk(categorization?.hooks, "h"),
      formatos: mk(deepContent?.formats?.formatos, "f"),
    };
  }, [categorization, deepContent, postsById, stats]);
  const list = rows[tab] || [];
  const allSaves = list.map((r) => r.saves ?? 0);
  return (
    <section id="evidencia" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print-card">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><BarChart3 size={18} /> {tx("Evidencia que explica el resultado", "Evidence behind the results")}</h3>
        <button onClick={onPosts} className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline no-print">{tx("Ver publicaciones analizadas", "View analyzed posts")} <ArrowRight size={12} /></button>
      </div>
      <div className="mb-2 flex gap-4 border-b border-slate-200 text-sm font-semibold no-print">
        {[["temas", tx("Temas", "Topics")], ["hooks", "Hooks"], ["formatos", tx("Formatos", "Formats")]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-1 pb-2 ${tab === k ? "border-ambar text-slate-900" : "border-transparent text-slate-500"}`}>{l}</button>
        ))}
      </div>
      {list.length ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-2">#</th><th className="py-2 pr-2">{tx("Tema", "Topic")}</th><th className="py-2 pr-2">Engagement</th><th className="py-2 pr-2">{tx("Alcance vs. tu promedio", "Reach vs. your average")}</th><th className="py-2 pr-2">{tx("Guardados", "Saves")}</th><th className="py-2">{tx("Qué hacer", "What to do")}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r, i) => {
              const sig = signalFor(r.lift);
              const lvl = r.saves != null ? levelFor(r.saves, allSaves) : null;
              return (
                <tr key={r.key + r.id} className="border-t border-slate-100">
                  <td className="py-2 pr-2 text-slate-400">{i + 1}</td>
                  <td className="py-2 pr-2">
                    <span className="flex items-center gap-2">
                      {r.first ? <Thumb post={r.first} className="h-7 w-9" /> : <span className="h-7 w-9 rounded-md bg-slate-100" />}
                      <span className="font-semibold text-slate-900">{r.nombre}</span>
                    </span>
                  </td>
                  <td className="py-2 pr-2 font-bold text-slate-900">{fmtPct(r.er)}</td>
                  <td className="py-2 pr-2">
                    {r.ratio != null ? (
                      <span className={`flex items-center gap-1 font-bold ${r.ratio >= 1 ? "text-sana" : "text-quemada"}`}>
                        {r.ratio >= 1 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{dec1(r.ratio)}x
                      </span>
                    ) : <span className="text-slate-400">—</span>}
                  </td>
                  <td className="py-2 pr-2">{lvl ? <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${lvl.chip}`}>{lvl.label}</span> : <span className="text-slate-400">—</span>}</td>
                  <td className="py-2"><span className={`rounded-md px-2 py-0.5 text-xs font-bold ${sig.chip}`}>{sig.label}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="py-6 text-center text-sm text-slate-500">{tx("Sin datos para esta vista.", "No data for this view.")}</p>
      )}
      <p className="mt-3 text-[11px] leading-snug text-slate-500">
        {tx(
          <><strong className="text-slate-700">Cómo leerla:</strong> Engagement = likes, comentarios, guardados y compartidos por cada 100 personas alcanzadas.
          "1,5x" = llega a una vez y media más gente que tu publicación promedio. <strong className="text-slate-700">Escalar</strong> = haz más de esto; <strong className="text-slate-700">Reducir</strong> = haz menos.</>,
          <><strong className="text-slate-700">How to read it:</strong> Engagement = likes, comments, saves and shares per 100 people reached.
          "1.5x" = reaches one and a half times more people than your average post. <strong className="text-slate-700">Scale</strong> = do more of this; <strong className="text-slate-700">Reduce</strong> = do less.</>,
        )}
      </p>
    </section>
  );
}

export default function AiDiagnosis({ categorization, posts = [], stats, deepContent, onRun, isDemo, onGoToPlan, onGoToPosts, onAddToPlanner, onGoToIdeas }) {
  const d = categorization?.diagnostico;
  const postsById = useMemo(() => Object.fromEntries(posts.map((p) => [p.id, p])), [posts]);

  if (!d) {
    const outdated = categorization?.ok;
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center print-card">
        <Sparkles size={30} className="mx-auto text-ambar" />
        <p className="mt-3 text-lg font-extrabold text-slate-900">{outdated ? tx("Tu análisis es de la versión anterior.", "Your analysis is from the previous version.") : tx("Aún no hay diagnóstico con IA.", "No AI diagnosis yet.")}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{tx("Genera el análisis para entender qué está funcionando, qué está frenando tu cuenta y por qué.", "Run the analysis to understand what’s working, what’s holding your account back, and why.")}</p>
        {onRun && !isDemo && (
          <button onClick={onRun} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon no-print"><Sparkles size={15} /> {tx("Generar análisis", "Run analysis")}</button>
        )}
      </div>
    );
  }

  const recs = d.recomendaciones || [];
  const metas = d.proximoMes?.metas || [];
  const names = [...(categorization.categorias || []).map((c) => c.nombre), ...(categorization.hooks || []).map((h) => h.nombre)];
  const puntos = d.enPalabrasSimples?.length
    ? d.enPalabrasSimples
    : splitSentences(d.resumen).map((texto, i, arr) => ({ titulo: i === 0 ? tx("Lo que te funciona", "What works for you") : i === arr.length - 1 ? tx("Qué cambiar ya", "What to change now") : "", texto }));
  const metaIcons = [BarChart3, Users, Bookmark, Flag];

  return (
    <div className="space-y-5">
      {/* Hallazgo principal */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ambar/20 text-ambar-dark"><Target size={28} /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-marca text-ambar-dark">{tx("Hallazgo principal", "Key finding")}</p>
              <h1 className="mt-1 text-2xl font-extrabold leading-tight text-slate-900">{simplify(d.veredicto)}</h1>
              {(d.subtitulo || d.proximoMes?.enfoque) && <p className="mt-1 text-lg text-slate-600">{simplify(d.subtitulo || d.proximoMes.enfoque)}</p>}
            </div>
          </div>
          <div className="flex shrink-0 gap-2 no-print">
            {onGoToIdeas && <button onClick={onGoToIdeas} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95"><Lightbulb size={15} /> {tx("Dame ideas con esto", "Give me ideas from this")}</button>}
            <button onClick={onGoToPlan} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50">{tx("Crear plan de acción", "Create action plan")} <ArrowRight size={15} /></button>
            <button onClick={() => document.getElementById("evidencia")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"><BarChart3 size={15} /> {tx("Ver evidencia", "See evidence")}</button>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-ambar/40 bg-ambar/10 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-marca text-ambar-dark"><Lightbulb size={13} /> {tx("En palabras simples", "In plain words")}</p>
          <ul className="mt-3 grid gap-2.5 md:grid-cols-2">
            {puntos.map((pt, i) => (
              <li key={i} className="flex gap-3 rounded-lg bg-white/70 px-3.5 py-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ambar text-[11px] font-extrabold text-carbon">{i + 1}</span>
                <p className="text-[14px] leading-relaxed text-slate-700">
                  {pt.titulo && <strong className="mr-1 font-extrabold text-slate-900">{pt.titulo}:</strong>}
                  <Emphasis text={pt.texto} names={names} postsById={postsById} />
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-marfil p-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900"><Mic2 size={14} /> {tx("Tono y voz", "Tone & voice")}</p>
            <p className="mt-1 text-sm text-slate-600"><Emphasis text={d.tonoYVoz} names={names} postsById={postsById} /></p>
          </div>
          <div className="rounded-xl bg-marfil p-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900"><Users size={14} /> {tx("Tu audiencia", "Your audience")}</p>
            <p className="mt-1 text-sm text-slate-600"><Emphasis text={d.audiencia} names={names} postsById={postsById} /></p>
          </div>
        </div>
      </section>

      {/* Señales */}
      <div className="grid gap-4 lg:grid-cols-3">
        <SignalColumn icon={BarChart3} tone="text-sana" title={tx("Fortalezas", "Strengths")} names={names} items={d.fortalezas || []} postsById={postsById} stats={stats} positive onExplore={onGoToPosts} />
        <SignalColumn icon={AlertTriangle} tone="text-quemada" title={tx("Frenos", "Blockers")} names={names} items={d.debilidades || []} postsById={postsById} stats={stats} positive={false} onExplore={onGoToPosts} />
        <SignalColumn icon={Trophy} tone="text-ambar-dark" title={tx("Patrones ganadores", "Winning patterns")} names={names} items={d.patronesGanadores || []} postsById={postsById} stats={stats} positive onExplore={onGoToPosts} />
      </div>

      {/* Evidencia + foco */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <EvidenceTable categorization={categorization} postsById={postsById} stats={stats} deepContent={deepContent} onPosts={onGoToPosts} />
        </div>
        {d.proximoMes && (
          <section className="rounded-2xl bg-carbon p-5 text-white shadow-sm print-card">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-extrabold"><Target size={17} className="text-ambar" /> {tx("Foco del próximo mes", "Next month’s focus")}</h3>
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/80">{tx("Objetivo", "Goal")}</span>
            </div>
            <p className="mt-2 text-lg font-extrabold leading-snug">{d.proximoMes.enfoque}</p>
            <ul className="mt-3 space-y-2 border-t border-white/10 pt-3">
              {metas.map((m, i) => {
                const I = metaIcons[i % metaIcons.length];
                return <li key={m} className="flex items-start gap-2 text-sm text-white/85"><I size={15} className="mt-0.5 shrink-0 text-ambar" />{m}</li>;
              })}
            </ul>
            <button onClick={onGoToPlan} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print">{tx("Usar como objetivo", "Set as goal")} <ArrowRight size={15} /></button>
          </section>
        )}
      </div>

      {/* Qué hacer ahora */}
      {recs.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><ListChecks size={18} /> {tx("Qué hacer ahora", "What to do now")}</h3>
            <button onClick={onGoToPlan} className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline no-print">{tx(`Ver las ${recs.length} recomendaciones`, `View all ${recs.length} recommendations`)} <ArrowRight size={12} /></button>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {recs.slice(0, 3).map((r, i) => (
              <div key={r.accion} className="flex gap-3 border-slate-200 md:border-l md:pl-4 md:first:border-0 md:first:pl-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-carbon text-xs font-extrabold text-white">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-slate-900">
                    {r.accion} <span className={`ml-1 rounded-md px-1.5 py-0.5 align-middle text-[10px] font-extrabold uppercase ${PRIORITY[r.prioridad] || PRIORITY.baja}`}>{PRIORITY_LABEL()[r.prioridad] || r.prioridad}</span>
                  </p>
                  <p className="mt-1 text-xs leading-snug text-slate-600"><Emphasis text={r.porQue} names={names} postsById={postsById} /></p>
                  <p className="mt-1 flex items-center gap-1 text-xs font-bold text-sana"><ArrowUpRight size={12} /> {r.impactoEsperado}</p>
                  <div className="mt-2 flex gap-2 no-print">
                    <button onClick={() => onGoToPlan(i)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">{tx("Ver detalle", "View details")}</button>
                    <button onClick={() => onAddToPlanner?.(r)} className="rounded-lg border border-ambar/60 bg-ambar/10 px-3 py-1.5 text-xs font-bold text-ambar-dark hover:bg-ambar/20">{tx("Añadir al plan", "Add to plan")}</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
