// Home ("Resumen"): lo más importante de la cuenta hoy. Acciones de IA,
// impulso de la semana, métricas clave, crecimiento, la decisión que la IA
// recomienda, mejores horarios, avance del plan y el top de contenido.
import { useState } from "react";
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from "recharts";
import {
  Zap, ArrowRight, ListChecks, CheckCircle2, Users, Heart, BarChart3, Eye, Play, Sparkles, Clock, Star,
  Calendar, TrendingUp, FileText, Flame, MessageCircle, ThumbsUp, Bookmark,
} from "lucide-react";
import AiActionsBar from "../AI/AiActionsBar.jsx";
import { nextMonthlyRun } from "../../lib/aiSchedule.js";
import { readPlanProgress } from "../../lib/planState.js";
import { weeklyMomentum, topRecentPosts, bestSlots, chrono, fmtInt, fmtK, fmtPct, postTitle, thumbOf, views, likes, comments } from "../../lib/derived.js";

const HEALTH = {
  verde: { label: "Cuenta saludable", chip: "bg-sana/15 text-sana", dot: "bg-sana" },
  amarillo: { label: "Cuenta en alerta", chip: "bg-ambar/20 text-ambar-dark", dot: "bg-ambar" },
  rojo: { label: "Cuenta quemada", chip: "bg-quemada/15 text-quemada", dot: "bg-quemada" },
};

function Spark({ data, color, height = 44 }) {
  if (!data || data.length < 2) return null;
  const id = `hs-${color.replace("#", "")}-${data.length}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data.map((v, i) => ({ i, v }))} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {/* Escala al rango real: si no, series como seguidores (24.600±100) salen como un bloque plano. */}
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${id})`} dot={false} isAnimationActive animationDuration={900} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ---------- Impulso de la semana ----------
function MomentumBanner({ momentum, zone, burnIndex, diagnosis, onDiagnosis, onPlan }) {
  const m = momentum;
  const h = HEALTH[zone] || HEALTH.amarillo;
  const cat = m.topCategory;
  const title = m.gained ? "Tu cuenta ganó impulso esta semana." : "Tu cuenta perdió impulso esta semana.";
  const hasCat = cat && cat.lift > 0;
  const sub = hasCat
    ? m.gained ? `${cat.nombre} está empujando el crecimiento.` : `${cat.nombre} es lo que mejor te está rindiendo.`
    : m.gained ? "Tu alcance viene subiendo." : "Tu alcance viene bajando.";
  const body = hasCat
    ? m.gained
      ? `Tus publicaciones sobre ${cat.nombre} generan ${cat.lift}% más engagement que tu promedio. Es el momento de duplicar la apuesta.`
      : `Tus últimas publicaciones alcanzaron ${Math.abs(m.pct)}% menos cuentas que las anteriores, pero las de ${cat.nombre} generan ${cat.lift}% más engagement que tu promedio. Concentra ahí los próximos videos.`
    : m.gained
      ? `Tus últimas publicaciones alcanzaron ${Math.abs(m.pct)}% más cuentas que las anteriores. Aprovecha el envión con más contenido del que mejor rinde.`
      : `Tus últimas publicaciones alcanzaron ${Math.abs(m.pct)}% menos cuentas que las anteriores. Revisa el diagnóstico para saber qué cambiar.`;

  return (
    <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card lg:grid-cols-[1.25fr_1fr_0.8fr]">
      <div className="flex gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ambar text-carbon">
          <Zap size={26} />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold leading-tight text-slate-900">{title}</h2>
          <p className="mt-0.5 text-base font-semibold text-slate-700">{sub}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
          <div className="mt-3 flex flex-wrap gap-2 no-print">
            <button onClick={onDiagnosis} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95">
              Ver diagnóstico <ArrowRight size={15} />
            </button>
            <button onClick={onPlan} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              <ListChecks size={15} /> Abrir plan de acción
            </button>
          </div>
        </div>
      </div>

      <div className="relative min-h-[120px]">
        <div className="absolute left-1/2 top-1 z-10 -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-center shadow-sm">
          <p className={`text-base font-extrabold ${m.gained ? "text-sana" : "text-quemada"}`}>{m.gained ? "+" : ""}{m.pct}%</p>
          <p className="text-[10px] text-slate-500">vs. {m.fallback ? "publicaciones anteriores" : "semana anterior"}</p>
        </div>
        <div className="h-full pt-8">
          <Spark data={m.spark} color="#E8A33D" height={100} />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-marfil/60 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold ${h.chip}`}>
            <span className={`h-2 w-2 rounded-full ${h.dot}`} /> {h.label}
          </span>
          <span className="text-right leading-none" title="Índice de salud: más bajo es más sano">
            <span className="text-2xl font-extrabold text-slate-900">{burnIndex}</span>
            <span className="text-xs font-semibold text-slate-400">/100</span>
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">{diagnosis}</p>
        <p className="mt-3 flex items-center gap-1.5 border-t border-slate-200 pt-2 text-[11px] font-semibold text-slate-600">
          <Calendar size={12} /> Próximo análisis automático · {nextMonthlyRun()}
        </p>
      </div>
    </section>
  );
}

// ---------- Métricas clave ----------
// Tarjeta de métrica. La seleccionada se pinta en carbón con detalle ámbar y
// es la que muestra la gráfica grande de abajo.
function Stat({ icon: Icon, tone, label, value, delta, deltaLabel, spark, color, sub, selected, onSelect }) {
  return (
    <button
      onClick={onSelect}
      className={`flex items-center gap-3 rounded-2xl border p-4 text-left shadow-sm transition print-card ${
        selected ? "border-carbon bg-carbon text-white ring-2 ring-ambar/60" : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${selected ? "text-white/70" : "text-slate-600"}`}>
          <span className={`flex h-6 w-6 items-center justify-center rounded-md ${selected ? "bg-ambar text-carbon" : tone}`}><Icon size={14} /></span>
          {label}
        </p>
        <p className={`mt-1 text-[26px] font-extrabold leading-none tracking-tight ${selected ? "text-white" : "text-slate-900"}`}>{value}</p>
        {delta != null ? (
          <p className={`mt-1.5 flex items-center gap-1 text-xs font-bold ${delta >= 0 ? "text-sana" : "text-quemada"}`}>
            <TrendingUp size={12} className={delta < 0 ? "rotate-180" : ""} /> {delta >= 0 ? "+" : ""}{deltaLabel ?? `${delta}%`}
          </p>
        ) : sub ? (
          <p className={`mt-1.5 text-xs ${selected ? "text-white/60" : "text-slate-500"}`}>{sub}</p>
        ) : null}
      </div>
      <div className="w-24 shrink-0">
        <Spark data={spark} color={selected ? "#E8A33D" : color} />
      </div>
    </button>
  );
}

// ---------- Crecimiento ----------
const METRICS = {
  seguidores: { label: "Seguidores", sub: (n) => `Evolución de seguidores en los últimos ${n} días.`, tip: "Seguidores", fmt: (v) => v.toLocaleString("es") },
  engagement: { label: "Engagement", sub: () => "Engagement rate de cada publicación, en orden.", tip: "Engagement", fmt: (v) => fmtPct(v) },
  reach_rate: { label: "Reach rate", sub: () => "Porcentaje de tus seguidores que vio cada publicación.", tip: "Reach rate", fmt: (v) => fmtPct(v, 1) },
  alcance: { label: "Alcance", sub: () => "Alcance de cada publicación, en orden.", tip: "Alcance", fmt: (v) => v.toLocaleString("es") },
  formato: { label: "Formato líder", sub: (n, f) => `Alcance de tus ${f || "publicaciones"}, en orden.`, tip: "Alcance", fmt: (v) => v.toLocaleString("es") },
};

function GrowthCard({ growth, posts, stats, profile, mode, setMode, strongest }) {
  const daily = growth?.daily || [];
  const netSum = daily.reduce((s, d) => s + d.net, 0);
  let running = (growth?.currentFollowers || 0) - netSum;
  const followersData = daily.map((d) => {
    running += d.net;
    return { fecha: new Date(d.date + "T00:00:00").toLocaleDateString("es", { day: "numeric", month: "short" }), v: running };
  });
  const ordered = chrono(posts);
  const dateOf = (p) => new Date(p.timestamp).toLocaleDateString("es", { day: "numeric", month: "short" });
  const series = {
    seguidores: followersData,
    engagement: ordered.map((p) => ({ fecha: dateOf(p), v: p.engagementRate ?? 0 })),
    reach_rate: profile?.followersCount ? ordered.map((p) => ({ fecha: dateOf(p), v: (p.insights.reach / profile.followersCount) * 100 })) : [],
    alcance: ordered.map((p) => ({ fecha: dateOf(p), v: p.insights.reach })),
    formato: ordered.filter((p) => p.mediaProductType === strongest).map((p) => ({ fecha: dateOf(p), v: p.insights.reach })),
  };
  const m = METRICS[mode] || METRICS.seguidores;
  const data = series[mode] || [];
  const isPct = mode === "engagement" || mode === "reach_rate";
  const weekly = (growth?.weekly || []).map((w) => w.net);
  const last7 = growth?.totals?.last7;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Users size={16} /></span>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{mode === "seguidores" ? "Crecimiento de la cuenta" : `${m.label} en detalle`}</h2>
            <p className="text-xs text-slate-500">{m.sub(daily.length || 30, strongest)}</p>
          </div>
        </div>
        <div className="flex rounded-lg bg-slate-100 p-0.5 no-print">
          {Object.entries(METRICS).map(([k, v]) => (
            <button key={k} onClick={() => setMode(k)} className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${mode === k ? "bg-carbon text-white" : "text-slate-600"}`}>{v.label}</button>
          ))}
        </div>
      </div>

      {data.length >= 2 ? (
        <div className="relative">
          {mode === "seguidores" && last7 != null && (
            <div className="absolute right-3 top-2 z-10 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right shadow-sm">
              <p className="text-sm font-extrabold text-slate-900">{last7 >= 0 ? "+" : ""}{fmtInt(last7)} seguidores</p>
              <p className="text-[10px] text-slate-500">Esta semana</p>
            </div>
          )}
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="growthBlue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563EB" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
              <XAxis dataKey="fecha" stroke="#94a3b8" fontSize={11} minTickGap={24} tickLine={false} axisLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} width={52} tickLine={false} axisLine={false} domain={isPct ? [0, "auto"] : mode === "seguidores" ? ["dataMin - 50", "dataMax + 50"] : [0, "auto"]} tickFormatter={(v) => (isPct ? `${Number(v).toFixed(1).replace(".", ",")}%` : v.toLocaleString("es"))} />
              <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8 }} formatter={(v) => [m.fmt(v), m.tip]} />
              <Area type="monotone" dataKey="v" stroke="#2563EB" strokeWidth={2.5} fill="url(#growthBlue)" dot={false} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="py-10 text-center text-sm text-slate-500">Aún no hay suficiente historial para graficar. Vuelve en unos días.</p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MiniTile icon={BarChart3} label="Ritmo semanal" value={`${(growth?.avgWeeklyNet ?? 0) >= 0 ? "+" : ""}${fmtInt(growth?.avgWeeklyNet ?? 0)}`} sub="seguidores/semana" spark={weekly} color="#10B981" />
        <MiniTile icon={TrendingUp} label="Proyección mensual" value={`${(growth?.projection?.monthlyRate ?? 0) >= 0 ? "+" : ""}${fmtInt(growth?.projection?.monthlyRate ?? 0)}`} sub="seguidores (estimado)" spark={weekly} color="#10B981" />
        <MiniTile icon={FileText} label={`${stats.analyzedPosts}`} big value="posts analizados" sub="en este período" bars={chrono(posts).slice(-8).map((p) => p.insights.reach)} />
      </div>
    </section>
  );
}

function MiniTile({ icon: Icon, label, value, sub, spark, bars, color = "#2563EB", big }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Icon size={15} /></span>
      <div className="min-w-0 flex-1">
        {big ? (
          <>
            <p className="text-xl font-extrabold leading-none text-slate-900">{label}</p>
            <p className="text-xs font-semibold text-slate-700">{value}</p>
          </>
        ) : (
          <>
            <p className="text-[11px] font-semibold text-slate-500">{label}</p>
            <p className="text-xl font-extrabold leading-none text-slate-900">{value}</p>
          </>
        )}
        <p className="text-[10px] text-slate-500">{sub}</p>
      </div>
      <div className="w-16 shrink-0">
        {bars ? (
          <ResponsiveContainer width="100%" height={36}>
            <BarChart data={bars.map((v, i) => ({ i, v }))}><Bar dataKey="v" fill="#BFDBFE" radius={2} isAnimationActive={false} /></BarChart>
          </ResponsiveContainer>
        ) : (
          <Spark data={spark} color={color} height={36} />
        )}
      </div>
    </div>
  );
}

// ---------- Decisión recomendada ----------
function DecisionCard({ diagnostico, onPlan, onRun, isDemo }) {
  const rec = diagnostico?.recomendaciones?.[0];
  return (
    <section className="rounded-2xl bg-carbon p-5 text-white shadow-sm print-card">
      <p className="flex items-center gap-2 text-sm font-bold text-white/85">
        <Sparkles size={16} className="text-ambar" /> Decisión recomendada por IA
        <span className="rounded-md bg-ambar px-1.5 py-0.5 text-[10px] font-extrabold text-carbon">IA</span>
      </p>
      {rec ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-[1.3fr_1fr]">
          <div>
            <h3 className="text-[15px] font-extrabold leading-snug">{rec.accion}</h3>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/60">{rec.porQue}</p>
          </div>
          <div className="flex flex-col justify-between gap-3">
            <ul className="space-y-1.5">
              {(rec.comoHacerlo?.length ? rec.comoHacerlo : [rec.impactoEsperado]).slice(0, 3).map((s) => (
                <li key={s} className="flex items-start gap-2 text-[11px] leading-snug text-white/85"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-sana" />{s}</li>
              ))}
            </ul>
            <button onClick={onPlan} className="flex items-center justify-center gap-2 rounded-lg bg-ambar px-4 py-2 text-[13px] font-extrabold text-carbon hover:brightness-95 no-print">
              Convertir en tareas <ArrowRight size={15} />
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-white/75">Cuando corras el análisis profundo, aquí verás la acción que más impacto tendría este mes.</p>
          {onRun && !isDemo && (
            <button onClick={onRun} className="mt-3 flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon no-print">
              <Sparkles size={15} /> Generar análisis
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// ---------- Mejores momentos ----------
const DAY_ORDER = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const DAY_LABEL = { lunes: "Lun", martes: "Mar", miercoles: "Mié", jueves: "Jue", viernes: "Vie", sabado: "Sáb", domingo: "Dom" };

function MiniHeatmap({ timing }) {
  const heatmap = timing?.heatmap || [];
  if (!heatmap.length) return <p className="text-xs text-slate-500">Sin datos de horarios todavía.</p>;
  const ranges = [];
  const seen = new Set();
  for (const c of heatmap) if (!seen.has(c.rangeId)) { seen.add(c.rangeId); ranges.push(c); }
  const byKey = new Map(heatmap.map((c) => [`${c.day}|${c.rangeId}`, c]));
  const max = Math.max(0.01, ...heatmap.map((c) => c.avgER));
  const best = new Set(heatmap.filter((c) => c.count > 0).sort((a, b) => (b.count >= 2) - (a.count >= 2) || b.avgER - a.avgER).slice(0, 2).map((c) => `${c.day}|${c.rangeId}`));
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `30px repeat(${ranges.length}, minmax(0, 1fr))` }}>
      <div />
      {ranges.map((r) => <div key={r.rangeId} className="text-center text-[9px] font-semibold text-slate-400">{r.hourFrom}</div>)}
      {DAY_ORDER.flatMap((d) => [
        <div key={d} className="text-[10px] font-semibold text-slate-500">{DAY_LABEL[d]}</div>,
        ...ranges.map((r) => {
          const c = byKey.get(`${d}|${r.rangeId}`);
          const t = c && c.count ? c.avgER / max : 0;
          const isBest = best.has(`${d}|${r.rangeId}`);
          return (
            <div
              key={`${d}-${r.rangeId}`}
              title={c && c.count ? `${DAY_LABEL[d]} ${r.hourFrom}h · ER ${c.avgER}%` : ""}
              className={`relative h-5 rounded-[3px] ${isBest ? "ring-2 ring-carbon" : ""}`}
              style={{ background: t ? `rgba(124,58,237,${0.15 + t * 0.85})` : "#F1F5F9" }}
            >
              {isBest && <Star size={9} className="absolute inset-0 m-auto text-white" fill="white" />}
            </div>
          );
        }),
      ])}
    </div>
  );
}

function BestTimesCard({ timing }) {
  const slots = bestSlots(timing, 2);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Clock size={17} className="text-ambar-dark" /> Mejores momentos para publicar</h2>
        {slots.length > 0 && <p className="text-[11px] text-slate-500">{slots.map((s) => s.day).join(" y ")} de {slots[0].hours.replace(" – ", " a ")} h son tus momentos más fuertes.</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <MiniHeatmap timing={timing} />
        <div className="rounded-xl bg-marfil/70 p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800"><Star size={12} className="text-ambar-dark" fill="#E8A33D" /> Mejores horarios</p>
          {slots.length ? slots.map((s) => (
            <p key={s.day + s.hours} className="mt-1 text-lg font-extrabold leading-tight text-slate-900">{s.day} {s.hours}</p>
          )) : <p className="mt-1 text-sm text-slate-500">Publica más para detectarlos.</p>}
          <p className="mt-2 text-[11px] leading-snug text-slate-500">Basado en el engagement promedio por día y franja horaria{timing?.timeZone ? ` (${timing.timeZone})` : ""}.</p>
        </div>
      </div>
    </section>
  );
}

// ---------- Avance del plan ----------
function PlanProgressCard({ categorization, username, onPlan }) {
  const total = categorization?.diagnostico?.recomendaciones?.length || 0;
  const p = readPlanProgress(username, categorization?.generatedAt, total);
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><ListChecks size={17} /> Avance del plan</h2>
          <span className="text-xs text-slate-500">{p.done} de {total} acciones</span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-ambar transition-[width] duration-700" style={{ width: `${p.pct}%` }} />
          </div>
          <span className="text-sm font-extrabold text-slate-900">{p.pct}%</span>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">{total ? "Implementa las acciones recomendadas y acelera tu crecimiento." : "Genera el análisis para tener tu plan de acción."}</p>
      </div>
      <button onClick={onPlan} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print">
        {p.done ? "Continuar plan" : "Empezar plan"} <ArrowRight size={15} />
      </button>
    </section>
  );
}

// ---------- Top contenido ----------
function TopContent({ posts, meanReach, onAll }) {
  const { label, posts: top } = topRecentPosts(posts, meanReach, 3);
  if (!top.length) return null;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Flame size={17} className="text-quemada" /> Top contenido {label}</h2>
        <button onClick={onAll} className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline no-print">Ver todos <ArrowRight size={13} /></button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {top.map((p) => {
          const img = thumbOf(p);
          return (
            <a key={p.id} href={p.permalink} target="_blank" rel="noreferrer" className="flex gap-3 rounded-xl border border-slate-200 p-2.5 transition hover:border-ambar">
              <span className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-slate-700 to-slate-900">
                {img && <img src={img} alt="" className="h-full w-full object-cover" loading="lazy" />}
                {(p.mediaProductType === "REELS" || p.mediaType === "VIDEO") && (
                  <span className="absolute bottom-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-carbon"><Play size={10} fill="currentColor" /></span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold leading-snug text-slate-900">{postTitle(p)}</span>
                <span className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1"><Eye size={11} />{fmtK(views(p) || p.insights.reach)}</span>
                  <span className="flex items-center gap-1"><Heart size={11} />{fmtK(likes(p))}</span>
                  <span className="flex items-center gap-1"><MessageCircle size={11} />{fmtK(comments(p))}</span>
                </span>
                <span className={`mt-1.5 inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${p.vsMean >= 0 ? "bg-sana/15 text-sana" : "bg-quemada/15 text-quemada"}`}>
                  {p.vsMean >= 0 ? "+" : ""}{p.vsMean}% vs. media
                </span>
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

// ---------- Página ----------
export default function HomePage({ a, profile, isDemo, running, onTranscribe, onAnalyze, setTab }) {
  const [metric, setMetric] = useState("seguidores");
  const categorization = a.contentIntelligence?.categorization;
  const diagnostico = categorization?.diagnostico;
  const momentum = weeklyMomentum(a.posts, categorization, a.stats.meanReach);
  const ordered = chrono(a.posts);
  const erIndicator = a.deepAnalysis?.find((d) => d.key === "engagementRate");
  const reachIndicator = a.deepAnalysis?.find((d) => d.key === "reachRate");
  const strongest = a.stats?.byFormat ? Object.entries(a.stats.byFormat).sort((x, y) => y[1].medianReach - x[1].medianReach)[0]?.[0] : null;
  const followersSpark = (() => {
    const daily = a.growth?.daily || [];
    let run = (a.growth?.currentFollowers || profile?.followersCount || 0) - daily.reduce((s, d) => s + d.net, 0);
    return daily.map((d) => (run += d.net));
  })();
  const last30 = a.growth?.totals?.last30;

  return (
    <div className="space-y-5">
      <AiActionsBar aiStatus={a.aiStatus} isDemo={isDemo} running={running} onTranscribe={onTranscribe} onAnalyze={onAnalyze} />

      <MomentumBanner momentum={momentum} zone={a.zone} burnIndex={a.burnIndex} diagnosis={a.diagnosis} onDiagnosis={() => setTab("diagnostico_ia")} onPlan={() => setTab("plan")} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat selected={metric === "seguidores"} onSelect={() => setMetric("seguidores")} icon={Users} tone="bg-blue-50 text-blue-600" label="Seguidores" value={fmtInt(profile?.followersCount)} delta={last30 != null ? last30 : null} deltaLabel={last30 != null ? `${fmtInt(Math.abs(last30))} en 30 días` : null} spark={followersSpark.length > 1 ? followersSpark : ordered.map((p) => p.insights.reach)} color="#2563EB" />
        <Stat selected={metric === "engagement"} onSelect={() => setMetric("engagement")} icon={Heart} tone="bg-red-50 text-red-500" label="Engagement" value={fmtPct(a.stats.avgEngagementRate)} delta={erIndicator?.trendPct} spark={ordered.map((p) => p.engagementRate ?? 0)} color="#2563EB" />
        <Stat selected={metric === "reach_rate"} onSelect={() => setMetric("reach_rate")} icon={BarChart3} tone="bg-blue-50 text-blue-600" label="Reach rate" value={fmtPct(a.stats.reachRate * 100)} delta={reachIndicator?.trendPct} spark={profile?.followersCount ? ordered.map((p) => (p.insights.reach / profile.followersCount) * 100) : []} color="#2563EB" />
        <Stat selected={metric === "alcance"} onSelect={() => setMetric("alcance")} icon={Eye} tone="bg-blue-50 text-blue-600" label="Alcance medio" value={fmtInt(a.stats.meanReach)} sub="por publicación" spark={ordered.map((p) => p.insights.reach)} color="#2563EB" />
        <Stat selected={metric === "formato"} onSelect={() => setMetric("formato")} icon={Play} tone="bg-violet-50 text-violet-600" label="Formato líder" value={strongest || "—"} sub="por mediana de alcance" spark={ordered.filter((p) => p.mediaProductType === strongest).map((p) => p.insights.reach)} color="#7C3AED" />
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        <div className="space-y-5 xl:col-span-3">
          <GrowthCard growth={a.growth} posts={a.posts} stats={a.stats} profile={profile} mode={metric} setMode={setMetric} strongest={strongest} />
          <TopContent posts={a.posts} meanReach={a.stats.meanReach} onAll={() => setTab("publicaciones")} />
        </div>
        <div className="space-y-5 xl:col-span-2">
          <DecisionCard diagnostico={diagnostico} onPlan={() => setTab("plan")} onRun={running ? null : onAnalyze} isDemo={isDemo} />
          <BestTimesCard timing={a.contentIntelligence?.timing} />
          <PlanProgressCard categorization={categorization} username={profile?.username} onPlan={() => setTab("plan")} />
        </div>
      </div>
    </div>
  );
}
