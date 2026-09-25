// Home ("Resumen"): lo más importante de la cuenta hoy. Acciones de IA
// (plegadas), métricas clave con la salud de la cuenta primero, crecimiento,
// la decisión que la IA recomienda, mejores horarios, avance del plan, el top
// de contenido y, al final, el impulso de la semana.
import { useEffect, useState } from "react";
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Cell, ComposedChart, Line, ReferenceLine } from "recharts";
import {
  Zap, ArrowRight, ListChecks, CheckCircle2, Users, Heart, BarChart3, Eye, Play, Sparkles, Clock, Star,
  Activity, TrendingUp, FileText, Info, Flame, MessageCircle, ThumbsUp, Bookmark, Lock,
} from "lucide-react";
import AiActionsBar from "../AI/AiActionsBar.jsx";
import MiniHeatmap from "../Shared/MiniHeatmap.jsx";
import { SpikeDot, SpikeTooltip, SpikeList, spikeDays } from "./Spikes.jsx";
import { openUpgrade } from "../../lib/upgrade.js";
import { readPlanProgress } from "../../lib/planState.js";
import { tx, locale } from "../../lib/i18n.js";
import { weeklyMomentum, topRecentPosts, bestSlots, chrono, fmtInt, fmtK, fmtPct, postTitle, thumbOf, views, likes, comments } from "../../lib/derived.js";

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
function MomentumBanner({ momentum, onDiagnosis, onPlan }) {
  const m = momentum;
  const cat = m.topCategory;
  const title = m.gained ? tx("Tu cuenta ganó impulso esta semana.", "Your account gained momentum this week.") : tx("Tu cuenta perdió impulso esta semana.", "Your account lost momentum this week.");
  const hasCat = cat && cat.lift > 0;
  const sub = hasCat
    ? m.gained ? tx(`${cat.nombre} está empujando el crecimiento.`, `${cat.nombre} is driving your growth.`) : tx(`${cat.nombre} es lo que mejor te está rindiendo.`, `${cat.nombre} is your best-performing content.`)
    : m.gained ? tx("Tu alcance viene subiendo.", "Your reach is trending up.") : tx("Tu alcance viene bajando.", "Your reach is trending down.");
  const body = hasCat
    ? m.gained
      ? tx(`Tus publicaciones sobre ${cat.nombre} generan ${cat.lift}% más engagement que tu promedio. Es el momento de duplicar la apuesta.`, `Your posts about ${cat.nombre} get ${cat.lift}% more engagement than your average. Now's the time to double down.`)
      : tx(`Tus últimas publicaciones alcanzaron ${Math.abs(m.pct)}% menos cuentas que las anteriores, pero las de ${cat.nombre} generan ${cat.lift}% más engagement que tu promedio. Concentra ahí los próximos videos.`, `Your latest posts reached ${Math.abs(m.pct)}% fewer accounts than the previous ones, but your ${cat.nombre} posts get ${cat.lift}% more engagement than your average. Focus your next videos there.`)
    : m.gained
      ? tx(`Tus últimas publicaciones alcanzaron ${Math.abs(m.pct)}% más cuentas que las anteriores. Aprovecha el envión con más contenido del que mejor rinde.`, `Your latest posts reached ${Math.abs(m.pct)}% more accounts than the previous ones. Ride the wave with more of what performs best.`)
      : tx(`Tus últimas publicaciones alcanzaron ${Math.abs(m.pct)}% menos cuentas que las anteriores. Revisa el diagnóstico para saber qué cambiar.`, `Your latest posts reached ${Math.abs(m.pct)}% fewer accounts than the previous ones. Check the diagnosis to see what to change.`);

  return (
    <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card lg:grid-cols-[1.3fr_1fr]">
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
              {tx("Ver diagnóstico", "View diagnosis")} <ArrowRight size={15} />
            </button>
            <button onClick={onPlan} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              <ListChecks size={15} /> {tx("Abrir plan de acción", "Open action plan")}
            </button>
          </div>
        </div>
      </div>

      <div className="relative min-h-[120px]">
        <div className="absolute left-1/2 top-1 z-10 -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-center shadow-sm">
          <p className={`text-base font-extrabold ${m.gained ? "text-sana" : "text-quemada"}`}>{m.gained ? "+" : ""}{m.pct}%</p>
          <p className="text-[10px] text-slate-500">vs. {m.fallback ? tx("publicaciones anteriores", "previous posts") : tx("semana anterior", "previous week")}</p>
        </div>
        <div className="h-full pt-8">
          <Spark data={m.spark} color="#E8A33D" height={100} />
        </div>
      </div>

    </section>
  );
}

// ---------- Métricas clave ----------
// Tarjeta de métrica. La seleccionada se pinta en carbón con detalle ámbar y
// es la que muestra la gráfica grande de abajo.
// Estado en una palabra, mismo lenguaje en todas las tarjetas.
const STATUS_CLS = {
  bueno: "bg-sana/15 text-sana",
  medio: "bg-alerta/15 text-alerta",
  malo: "bg-quemada/10 text-quemada",
};

function InfoTip({ text, selected }) {
  if (!text) return null;
  return (
    <span className="group/info absolute right-2.5 top-2.5 z-10 no-print" onClick={(e) => e.stopPropagation()}>
      <span
        tabIndex={0}
        aria-label={text}
        className={`flex h-5 w-5 items-center justify-center rounded-full ${selected ? "text-white/50 hover:text-white" : "text-slate-300 hover:text-slate-600"} focus:outline-none focus-visible:ring-2 focus-visible:ring-ambar`}
      >
        <Info size={14} />
      </span>
      <span className="pointer-events-none absolute right-0 top-6 hidden w-64 rounded-xl bg-carbon p-3 text-left text-xs font-normal leading-relaxed text-white shadow-xl group-hover/info:block group-focus-within/info:block">
        {text}
      </span>
    </span>
  );
}

function Stat({ icon: Icon, tone, label, value, delta, deltaLabel, spark, color, sub, subClass, visual, selected, onSelect, status, info }) {
  return (
    <button
      onClick={onSelect}
      className={`relative flex items-center gap-3 rounded-2xl border p-4 text-left shadow-sm transition print-card ${
        selected ? "border-carbon bg-carbon text-white ring-2 ring-ambar/60" : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300"
      }`}
    >
      <div className="min-w-0 flex-1">
        {status && (
          <span className={`mb-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${STATUS_CLS[status.tone]}`}>
            {status.label}
          </span>
        )}
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${selected ? "text-white/70" : "text-slate-600"}`}>
          <span className={`flex h-6 w-6 items-center justify-center rounded-md ${selected ? "bg-ambar text-carbon" : tone}`}><Icon size={14} /></span>
          {label}
        </p>
        <p className={`mt-1 text-[26px] font-extrabold leading-none tracking-tight ${selected ? "text-white" : "text-slate-900"}`}>{value}</p>
        {delta != null ? (
          <p className={`mt-1 flex items-center gap-1 text-xs font-bold ${delta >= 0 ? "text-sana" : "text-quemada"}`}>
            <TrendingUp size={12} className={delta < 0 ? "rotate-180" : ""} /> {delta >= 0 ? "+" : ""}{deltaLabel ?? `${delta}%`}
          </p>
        ) : sub ? (
          <p className={`mt-1.5 text-xs ${subClass || (selected ? "text-white/60" : "text-slate-500")}`}>{sub}</p>
        ) : null}
      </div>
      <InfoTip text={info} selected={selected} />
      <div className="w-24 shrink-0">
        {visual || <Spark data={spark} color={selected ? "#E8A33D" : color} />}
      </div>
    </button>
  );
}

// ---------- Salud de la cuenta ----------
export const HEALTH = {
  // Getters: el texto se resuelve en el idioma actual cada vez que se lee.
  verde: { get label() { return tx("Sana", "Healthy"); }, text: "text-sana", bar: "bg-sana" },
  amarillo: { get label() { return tx("En alerta", "At risk"); }, text: "text-alerta", bar: "bg-alerta" },
  rojo: { get label() { return tx("Quemada", "Burned out"); }, text: "text-quemada", bar: "bg-quemada" },
};

// Factores del indice (server/analysis: reglas ponderadas, 0 = sano).
const FACTORS = () => ({
  reachTrend: tx("Tendencia del alcance", "Reach trend"),
  nonFollowerReach: tx("Alcance a no seguidores", "Non-follower reach"),
  reachRate: tx("Alcance vs. seguidores", "Reach vs. followers"),
  engagementRate: "Engagement",
  savesShares: tx("Guardados y compartidos", "Saves and shares"),
  reelsRetention: tx("Retención de Reels", "Reels retention"),
  contentFatigue: tx("Temas gastados", "Worn-out topics"),
  contentRepetition: tx("Te estás repitiendo", "Repeating yourself"),
  followBalance: tx("Seguidores ganados vs. perdidos", "Followers gained vs. lost"),
  postingRegularity: tx("Constancia al publicar", "Posting consistency"),
  hashtagRepetition: tx("Hashtags repetidos", "Repeated hashtags"),
});

// La salud que ve el usuario va de 0 (quemada) a 100 (muy sana): es el
// inverso del indice de quemado que calcula server/analysis.
export const healthScore = (burnIndex) => 100 - Math.max(0, Math.min(100, burnIndex ?? 0));

// Medidor chiquito para la tarjeta de metricas (mismas 3 zonas que Gauge).
function MiniGauge({ value = 0 }) {
  const a = Math.PI * (1 - Math.max(0, Math.min(100, value)) / 100);
  const arc = (from, to, color) => {
    const p = (v) => {
      const ang = Math.PI * (1 - v / 100);
      return `${30 + 24 * Math.cos(ang)} ${30 - 24 * Math.sin(ang)}`;
    };
    return <path d={`M ${p(from)} A 24 24 0 0 1 ${p(to)}`} fill="none" stroke={color} strokeWidth="7" />;
  };
  return (
    <svg viewBox="0 0 60 36" className="ml-auto h-12 w-20">
      {arc(0, 33, "#ef4444")}
      {arc(34, 66, "#f59e0b")}
      {arc(67, 100, "#22c55e")}
      <line x1="30" y1="30" x2={30 + 19 * Math.cos(a)} y2={30 - 19 * Math.sin(a)} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="30" cy="30" r="3" fill="currentColor" />
    </svg>
  );
}

// Color segun la salud, por zona y con tono que se mueve dentro de ella:
// quemada = rojos, en alerta = ambar/naranja, sana = verdes (mas intenso cuanto mas sana).
const healthColor = (h) => {
  const v = Math.max(0, Math.min(100, h));
  if (v < 34) return `hsl(${Math.round(v * 0.45)}, 78%, 50%)`;
  if (v < 67) return `hsl(${Math.round(28 + (v - 34) * 0.6)}, 88%, 47%)`;
  return `hsl(${Math.round(100 + (v - 67) * 1.2)}, 62%, ${Math.round(44 - (v - 67) * 0.15)}%)`;
};

// Anillo de salud: se llena animado desde 0 hasta el puntaje; el numero sube
// a la par y el color pasa por rojo -> ambar -> verde segun por donde va.
function HealthRing({ value }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const target = Math.max(0, Math.min(100, value || 0));
    const duration = 900 + target * 14; // mas largo cuanto mas lejos llega (hasta ~2.3 s)
    let start;
    let raf;
    const tick = (t) => {
      if (start == null) start = t;
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  const R = 42;
  const C = 2 * Math.PI * R;
  const color = healthColor(shown);
  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#EEF2F7" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - shown / 100)}
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold tabular-nums leading-none" style={{ color }}>{Math.round(shown)}</span>
        <span className="text-[11px] font-semibold text-slate-400">/100</span>
      </div>
    </div>
  );
}

// "Como se calcula": mismo comportamiento que la "i" de las tarjetas
// (pasar el cursor, enfocar o tocar), pero con la formula real y sus pesos.
function FormulaTip({ factors, score, lockedCount = 0 }) {
  const [open, setOpen] = useState(false);
  // Lo que no explican las filas visibles: el ajuste por los factores más bajos (y, en Free, los factores Pro).
  const adjust = score - factors.reduce((sum, [, f]) => sum + (100 - f.score) * f.weight, 0);
  return (
    <span className="group/formula relative mt-1.5 inline-block no-print">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
      >
        <Info size={13} /> {tx("Cómo se calcula", "How it's calculated")}
      </button>
      <span
        className={`absolute left-0 top-6 z-30 w-80 rounded-xl bg-carbon p-3.5 text-left text-xs leading-relaxed text-white shadow-xl ${open ? "block" : "hidden"} group-hover/formula:block`}
      >
        <span className="block font-bold text-ambar">{tx("Salud = factores × su peso, con un ajuste por los más bajos", "Health = factors × their weight, adjusted for the weakest ones")}</span>
        <span className="mt-1 block text-white/70">
          {tx(
            "Cada factor se mide de 0 (quemado) a 100 (sano) y pesa según su importancia. Los dos factores más bajos pesan un poco más, para que una alarma no se diluya entre los que están bien.",
            "Each factor is scored from 0 (burned out) to 100 (healthy) and weighted by importance. The two weakest factors count a bit more, so an alarm doesn't get diluted by the healthy ones."
          )}
        </span>
        <span className="mt-2 block space-y-1">
          {factors.map(([key, f]) => {
            const h = 100 - f.score;
            return (
              <span key={key} className="flex justify-between gap-3">
                <span className="text-white/80">
                  {FACTORS()[key] || key} <span className="text-white/40">{h} × {Math.round(f.weight * 100)}%</span>
                </span>
                <span className="tabular-nums text-white/60">{(h * f.weight).toLocaleString(locale(), { maximumFractionDigits: 1 })}</span>
              </span>
            );
          })}
          {Math.abs(adjust) >= 0.5 && (
            <span className="flex justify-between gap-3">
              <span className="text-white/80">{lockedCount ? tx("Factores Pro y ajuste por los más bajos", "Pro factors and weakest-factor adjustment") : tx("Ajuste por los factores más bajos", "Weakest-factor adjustment")}</span>
              <span className="tabular-nums text-white/60">{adjust > 0 ? "+" : "−"}{Math.abs(adjust).toLocaleString(locale(), { maximumFractionDigits: 1 })}</span>
            </span>
          )}
        </span>
        <span className="mt-2 flex justify-between border-t border-white/15 pt-2 font-bold">
          <span>{tx("Salud de tu cuenta", "Account health")}</span>
          <span className="text-ambar">{score}/100</span>
        </span>
      </span>
    </span>
  );
}

function HealthDetail({ health, onDiagnosis }) {
  const score = healthScore(health?.burnIndex);
  const zone = HEALTH[health?.zone] || HEALTH.amarillo;
  // Los factores sin datos (ej. Meta no entregó la métrica) no entran al índice: no se muestran.
  // En Free, los que no están entre los 3 principales llegan bloqueados (lib/gating.js del servidor).
  const all = Object.entries(health?.breakdown || {}).filter(([, f]) => !f.insuficiente);
  const factors = all.filter(([, f]) => !f.locked).sort((x, y) => y[1].contribution - x[1].contribution);
  const lockedCount = all.length - factors.length;
  // Cada factor tambien en escala de salud: 100 = sano.
  const zoneOf = (h) => (h >= 67 ? HEALTH.verde : h >= 34 ? HEALTH.amarillo : HEALTH.rojo);
  const pill = health?.zone === "verde" ? "bg-sana/15 text-sana" : health?.zone === "rojo" ? "bg-quemada/10 text-quemada" : "bg-alerta/15 text-alerta";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-5">
        <HealthRing value={score} />
        <div className="min-w-0 flex-1">
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wide ${pill}`}>{zone.label}</span>
          {health?.diagnosis && <p className="mt-2 text-sm text-slate-700">{health.diagnosis}</p>}
          <FormulaTip factors={factors} score={score} lockedCount={lockedCount} />
        </div>
      </div>
      <p className="mb-2 mt-5 text-[11px] font-bold uppercase tracking-wide text-slate-400">{tx("Qué lo está moviendo", "What's driving it")}</p>
      <ul className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {factors.map(([key, f]) => {
          const h = 100 - f.score;
          const z = zoneOf(h);
          return (
            <li key={key}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700">{FACTORS()[key] || key}</span>
                <span className={`text-[11px] font-bold ${z.text}`}>{z.label}</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full" style={{ width: `${Math.max(4, h)}%`, background: healthColor(h) }} />
              </div>
              {f.explanation && <p className="mt-1 text-[11px] leading-snug text-slate-500">{f.explanation}</p>}
            </li>
          );
        })}
      </ul>
      {(lockedCount > 0 || health?.lockedAlerts > 0) && (
        <button
          onClick={() => openUpgrade(health?.lockedAlerts > 0 ? tx("Detectamos una alerta en tu cuenta: la ves con Pro.", "We detected an alert on your account: see it with Pro.") : null)}
          className="mt-4 flex w-full items-center gap-3 rounded-xl border border-dashed border-ambar/70 bg-ambar/5 px-4 py-3 text-left hover:bg-ambar/10 no-print"
        >
          <Lock size={16} className="shrink-0 text-ambar-dark" />
          <span className="min-w-0 flex-1 text-sm text-slate-700">
            {health?.lockedAlerts > 0 && <b className="text-quemada">{tx(`${health.lockedAlerts} alerta en tu cuenta. `, `${health.lockedAlerts} alert on your account. `)}</b>}
            {lockedCount > 0 &&
              (lockedCount === 1
                ? tx("1 factor más de tu salud, temas gastados y si te estás repitiendo.", "1 more health factor, worn-out topics and whether you're repeating yourself.")
                : tx(`${lockedCount} factores más de tu salud, temas gastados y si te estás repitiendo.`, `${lockedCount} more health factors, worn-out topics and whether you're repeating yourself.`))}
          </span>
          <span className="shrink-0 rounded-full bg-carbon px-2.5 py-1 text-xs font-extrabold text-ambar">{tx("Ver con Pro", "See with Pro")}</span>
        </button>
      )}
      <div className="mt-5 flex justify-center no-print">
        <button onClick={onDiagnosis} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon hover:brightness-95">
          {tx("Ver diagnóstico completo", "View full diagnosis")} <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}

// ---------- Crecimiento ----------
const METRICS = {
  // Getters: textos en el idioma actual cada vez que se leen.
  salud: { get label() { return tx("Salud", "Health"); }, sub: () => tx("De 0 a 100: más alto es más sano. Así se calcula la tuya.", "From 0 to 100: higher is healthier. Here's how yours is calculated."), tip: "", fmt: (v) => v },
  seguidores: { get label() { return tx("Seguidores", "Followers"); }, sub: (n) => tx(`Evolución de seguidores en los últimos ${n} días.`, `Follower growth over the last ${n} days.`), get tip() { return tx("Seguidores", "Followers"); }, fmt: (v) => v.toLocaleString(locale()) },
  engagement: { label: "Engagement", sub: () => tx("Engagement rate de cada publicación, en orden.", "Engagement rate for each post, in order."), tip: "Engagement", fmt: (v) => fmtPct(v) },
  reach_rate: { label: "Reach rate", sub: () => tx("Porcentaje de tus seguidores que vio cada publicación.", "Percentage of your followers who saw each post."), tip: "Reach rate", fmt: (v) => fmtPct(v, 1) },
  alcance: { get label() { return tx("Alcance", "Reach"); }, sub: () => tx("Alcance de cada publicación, en orden.", "Reach for each post, in order."), get tip() { return tx("Alcance", "Reach"); }, fmt: (v) => v.toLocaleString(locale()) },
};

// Vistas grandes de las tarjetitas de abajo (se abren al tocarlas).
const EXTRA = {
  ritmo: { get title() { return tx("Ritmo semanal", "Weekly pace"); }, sub: () => tx("Seguidores ganados (o perdidos) cada semana.", "Followers gained (or lost) each week.") },
  proyeccion: { get title() { return tx("Proyección a 30 días", "30-day projection"); }, sub: (g) => g?.projection?.texto || tx("Si mantienes tu ritmo actual.", "If you keep your current pace.") },
  posts: { get title() { return tx("Alcance por publicación", "Reach per post"); }, sub: (g, n) => tx(`Tus ${n} publicaciones analizadas, en orden. En color, las que superan tu promedio.`, `Your ${n} analyzed posts, in order. Highlighted: the ones above your average.`) },
};

const tooltipStyle = { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8 };

function ExtraChart({ mode, growth, followersData, ordered, meanReach }) {
  const fmtShort = (d) => new Date(d + (d.length === 10 ? "T00:00:00" : "")).toLocaleDateString(locale(), { day: "numeric", month: "short" });
  if (mode === "ritmo") {
    const data = (growth?.weekly || []).map((w) => ({ fecha: tx(`Sem. ${fmtShort(w.weekStart)}`, `Wk. ${fmtShort(w.weekStart)}`), v: w.net }));
    if (data.length < 1) return <p className="py-10 text-center text-sm text-slate-500">{tx("Aún no hay semanas completas para mostrar.", "No full weeks to show yet.")}</p>;
    return (
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
          <XAxis dataKey="fecha" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#94a3b8" fontSize={11} width={44} tickLine={false} axisLine={false} />
          <ReferenceLine y={0} stroke="#cbd5e1" />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => [tx(`${v >= 0 ? "+" : ""}${fmtInt(v)} seguidores`, `${v >= 0 ? "+" : ""}${fmtInt(v)} followers`), tx("Neto", "Net")]} />
          <Bar dataKey="v" radius={[6, 6, 0, 0]}>
            {data.map((d, i) => <Cell key={i} fill={d.v >= 0 ? "#10B981" : "#EF4444"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    );
  }
  if (mode === "proyeccion") {
    const perDay = growth?.avgDailyNet ?? (growth?.avgWeeklyNet ?? 0) / 7;
    const last = followersData[followersData.length - 1]?.v ?? growth?.currentFollowers ?? 0;
    const data = followersData.map((d, i) => ({ ...d, p: i === followersData.length - 1 ? d.v : undefined }));
    const today = new Date();
    for (let i = 1; i <= 30; i++) {
      const d = new Date(today.getTime() + i * 86400000);
      data.push({ fecha: d.toLocaleDateString(locale(), { day: "numeric", month: "short" }), p: Math.round(last + perDay * i) });
    }
    return (
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
          <XAxis dataKey="fecha" stroke="#94a3b8" fontSize={11} minTickGap={28} tickLine={false} axisLine={false} />
          <YAxis stroke="#94a3b8" fontSize={11} width={56} tickLine={false} axisLine={false} domain={["auto", "auto"]} tickFormatter={(v) => v.toLocaleString(locale())} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v, k) => [fmtInt(v), k === "p" ? tx("Proyección", "Projection") : tx("Seguidores", "Followers")]} />
          <Line type="monotone" dataKey="v" stroke="#2563EB" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="p" stroke="#10B981" strokeWidth={2.5} strokeDasharray="6 5" dot={false} connectNulls isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    );
  }
  const data = ordered.map((p) => ({ fecha: new Date(p.timestamp).toLocaleDateString(locale(), { day: "numeric", month: "short" }), v: p.insights.reach, t: postTitle(p) }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="fecha" stroke="#94a3b8" fontSize={11} minTickGap={20} tickLine={false} axisLine={false} />
        <YAxis stroke="#94a3b8" fontSize={11} width={52} tickLine={false} axisLine={false} tickFormatter={(v) => fmtK(v)} />
        <ReferenceLine y={meanReach} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: tx("promedio", "average"), position: "insideTopRight", fontSize: 10, fill: "#94a3b8" }} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [fmtInt(v), tx("Alcance", "Reach")]} labelFormatter={(l, pl) => pl?.[0]?.payload?.t || l} />
        <Bar dataKey="v" radius={[4, 4, 0, 0]}>
          {data.map((d, i) => <Cell key={i} fill={d.v >= meanReach ? "#2563EB" : "#BFDBFE"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Dias que cubre el periodo elegido (null para "ultimas N publicaciones").
function rangeDays(range) {
  const r = String(range || "");
  const c = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(r);
  if (c) return Math.round((Date.parse(c[2]) - Date.parse(c[1])) / 86400000) + 1;
  const d = /^(\d+)d$/.exec(r);
  return d ? Number(d[1]) : null;
}

function GrowthCard({ growth, posts, stats, profile, mode, setMode, strongest, health, onDiagnosis, range, spikes }) {
  const daily = growth?.daily || [];
  const netSum = daily.reduce((s, d) => s + d.net, 0);
  let running = (growth?.currentFollowers || 0) - netSum;
  // Picos explicados (server/analysis/spikes.js): se marcan en la gráfica.
  // Una racha de varios días (un viral trae gente varios días) marca cada día.
  const followerSpike = Object.fromEntries((spikes?.followers || []).flatMap((sp) => spikeDays(sp).map((d) => [d, sp])));
  const postSpike = (list) => Object.fromEntries((list || []).map((sp) => [sp.postId, sp]));
  const reachSpike = postSpike(spikes?.alcance);
  const erSpike = postSpike(spikes?.engagement);
  const byId = Object.fromEntries((posts || []).map((p) => [p.id, p]));
  const followersData = daily.map((d) => {
    running += d.net;
    return { fecha: new Date(d.date + "T00:00:00").toLocaleDateString(locale(), { day: "numeric", month: "short" }), v: running, spike: followerSpike[d.date] };
  });
  const ordered = chrono(posts);
  const dateOf = (p) => new Date(p.timestamp).toLocaleDateString(locale(), { day: "numeric", month: "short" });
  const series = {
    seguidores: followersData,
    engagement: ordered.map((p) => ({ fecha: dateOf(p), v: p.engagementRate ?? 0, spike: erSpike[p.id] })),
    reach_rate: profile?.followersCount ? ordered.map((p) => ({ fecha: dateOf(p), v: (p.insights.reach / profile.followersCount) * 100, spike: reachSpike[p.id] })) : [],
    alcance: ordered.map((p) => ({ fecha: dateOf(p), v: p.insights.reach, spike: reachSpike[p.id] })),
  };
  const spikeKind = mode === "seguidores" ? "followers" : mode === "engagement" ? "engagement" : "alcance";
  const spikeList = mode === "seguidores" ? spikes?.followers : mode === "engagement" ? spikes?.engagement : mode === "alcance" || mode === "reach_rate" ? spikes?.alcance : null;
  const m = METRICS[mode] || METRICS.seguidores;
  const extra = EXTRA[mode];
  const fmtD = (t) => new Date(t).toLocaleDateString(locale(), { day: "numeric", month: "short" });
  const postsPeriod = ordered.length ? tx(`${ordered.length} publicaciones, ${fmtD(ordered[0].timestamp)} – ${fmtD(ordered[ordered.length - 1].timestamp)}`, `${ordered.length} posts, ${fmtD(ordered[0].timestamp)} – ${fmtD(ordered[ordered.length - 1].timestamp)}`) : null;
  // Instagram solo entrega los seguidores dia a dia de los ultimos 30 dias.
  const followersCapped = (mode === "seguidores" || mode === "ritmo" || mode === "proyeccion") && (rangeDays(range) || 0) > 30;
  const data = series[mode] || [];
  const isPct = mode === "engagement" || mode === "reach_rate";
  const weekly = (growth?.weekly || []).map((w) => w.net);
  const last7 = growth?.totals?.last7;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">{mode === "salud" ? <Activity size={16} /> : <Users size={16} />}</span>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{extra ? extra.title : mode === "seguidores" ? tx("Crecimiento de la cuenta", "Account growth") : mode === "salud" ? tx("Salud de tu cuenta", "Account health") : tx(`${m.label} en detalle`, `${m.label} in detail`)}</h2>
            <p className="text-xs text-slate-500">
              {extra ? extra.sub(growth, ordered.length) : m.sub(daily.length || 30, strongest)}
              {postsPeriod && mode !== "seguidores" && mode !== "salud" && mode !== "ritmo" && mode !== "proyeccion" && <span className="text-slate-400"> · {postsPeriod}</span>}
            </p>
          </div>
        </div>
        <div className="flex rounded-lg bg-slate-100 p-0.5 no-print">
          {Object.entries(METRICS).map(([k, v]) => (
            <button key={k} onClick={() => setMode(k)} className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${mode === k ? "bg-carbon text-white" : "text-slate-600"}`}>{v.label}</button>
          ))}
        </div>
      </div>

      {followersCapped && (
        <p className="mb-3 rounded-lg bg-ambar/10 px-3 py-2 text-xs text-slate-700">
          {tx(
            <><b>Instagram solo entrega los seguidores día a día de los últimos 30 días</b>, por eso esta gráfica no cubre todo el periodo. Engagement, reach rate y alcance sí muestran el periodo completo, y desde ahora Creator Pulse guarda tu historial diario de seguidores para que esta gráfica vaya creciendo.</>,
            <><b>Instagram only provides daily follower counts for the last 30 days</b>, so this chart doesn't cover the whole period. Engagement, reach rate and reach do show the full period, and Creator Pulse now saves your daily follower history so this chart keeps growing.</>
          )}
        </p>
      )}
      {mode === "salud" ? (
        <HealthDetail health={health} onDiagnosis={onDiagnosis} />
      ) : extra ? (
        <ExtraChart mode={mode} growth={growth} followersData={followersData} ordered={ordered} meanReach={stats.meanReach} />
      ) : data.length >= 2 ? (
        <div className="relative">
          {mode === "seguidores" && last7 != null && (
            <div className="absolute right-3 top-2 z-10 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right shadow-sm">
              <p className="text-sm font-extrabold text-slate-900">{last7 >= 0 ? "+" : ""}{fmtInt(last7)} {tx("seguidores", "followers")}</p>
              <p className="text-[10px] text-slate-500">{tx("Esta semana", "This week")}</p>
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
              <YAxis stroke="#94a3b8" fontSize={11} width={52} tickLine={false} axisLine={false} domain={isPct ? [0, "auto"] : mode === "seguidores" ? ["dataMin - 50", "dataMax + 50"] : [0, "auto"]} tickFormatter={(v) => (isPct ? `${locale() === "es" ? Number(v).toFixed(1).replace(".", ",") : Number(v).toFixed(1)}%` : v.toLocaleString(locale()))} />
              <Tooltip content={<SpikeTooltip fmt={m.fmt} name={m.tip} byId={byId} kind={spikeKind} />} />
              <Area type="monotone" dataKey="v" stroke="#2563EB" strokeWidth={2.5} fill="url(#growthBlue)" dot={<SpikeDot />} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
          <SpikeList spikes={spikeList} byId={byId} kind={spikeKind} />
        </div>
      ) : (
        <p className="py-10 text-center text-sm text-slate-500">{tx("Aún no hay suficiente historial para graficar. Vuelve en unos días.", "Not enough history to chart yet. Check back in a few days.")}</p>
      )}

      {mode !== "salud" && <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MiniTile selected={mode === "ritmo"} onSelect={() => setMode("ritmo")} icon={BarChart3} label={tx("Ritmo semanal", "Weekly pace")} value={`${(growth?.avgWeeklyNet ?? 0) >= 0 ? "+" : ""}${fmtInt(growth?.avgWeeklyNet ?? 0)}`} sub={tx("seguidores/semana", "followers/week")} spark={weekly} color="#10B981" />
        <MiniTile selected={mode === "proyeccion"} onSelect={() => setMode("proyeccion")} icon={TrendingUp} label={tx("Proyección mensual", "Monthly projection")} value={`${(growth?.projection?.monthlyRate ?? 0) >= 0 ? "+" : ""}${fmtInt(growth?.projection?.monthlyRate ?? 0)}`} sub={tx("seguidores (estimado)", "followers (estimated)")} spark={weekly} color="#10B981" />
        <MiniTile selected={mode === "posts"} onSelect={() => setMode("posts")} icon={FileText} label={`${stats.analyzedPosts}`} big value={tx("posts analizados", "posts analyzed")} sub={tx("en este período", "in this period")} bars={chrono(posts).slice(-8).map((p) => p.insights.reach)} />
      </div>}
    </section>
  );
}

function MiniTile({ icon: Icon, label, value, sub, spark, bars, color = "#2563EB", big, selected, onSelect }) {
  return (
    <button
      onClick={onSelect}
      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${selected ? "border-carbon ring-2 ring-ambar/60" : "border-slate-200 hover:-translate-y-0.5 hover:border-slate-300"}`}
    >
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
    </button>
  );
}

// ---------- Decisión recomendada ----------
function DecisionCard({ diagnostico, onPlan, onRun, isDemo }) {
  const rec = diagnostico?.recomendaciones?.[0];
  return (
    <section className="rounded-2xl bg-carbon p-5 text-white shadow-sm print-card">
      <p className="flex items-center gap-2 text-sm font-bold text-white/85">
        <Sparkles size={16} className="text-ambar" /> {tx("Decisión recomendada por IA", "AI-recommended decision")}
        <span className="rounded-md bg-ambar px-1.5 py-0.5 text-[10px] font-extrabold text-carbon">{tx("IA", "AI")}</span>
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
              {tx("Convertir en tareas", "Turn into tasks")} <ArrowRight size={15} />
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-white/75">{tx("Cuando corras el análisis profundo, aquí verás la acción que más impacto tendría este mes.", "Once you run the deep analysis, you'll see the highest-impact action for this month here.")}</p>
          {onRun && !isDemo && (
            <button onClick={onRun} className="mt-3 flex items-center gap-2 rounded-lg bg-ambar px-4 py-2 text-sm font-extrabold text-carbon no-print">
              <Sparkles size={15} /> {tx("Generar análisis", "Generate analysis")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// ---------- Mejores momentos ----------
const DAY_FULL_ES = { lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves", viernes: "Viernes", sabado: "Sábado", domingo: "Domingo" };
const DAY_FULL_EN = { lunes: "Monday", martes: "Tuesday", miercoles: "Wednesday", jueves: "Thursday", viernes: "Friday", sabado: "Saturday", domingo: "Sunday" };

// Veredicto de un horario frente al engagement promedio de la cuenta.
function slotVerdict(cell, avg) {
  if (!cell || !cell.count) return { label: tx("Sin datos", "No data"), tone: "bg-slate-100 text-slate-600", text: tx("Todavía no has publicado en este horario, así que no sabemos cómo rinde. Si quieres probarlo, hazlo con un contenido que ya te haya funcionado.", "You haven't posted in this time slot yet, so we don't know how it performs. If you want to test it, use content that has already worked for you.") };
  const r = avg ? cell.avgER / avg : 1;
  const unsure = cell.count < 2 ? tx(" Ojo: es una sola publicación, tómalo como pista, no como regla.", " Heads up: it's a single post, so treat it as a hint, not a rule.") : "";
  if (r >= 1.2) return { label: tx("Muy buen horario", "Great time slot"), tone: "bg-sana/15 text-sana", text: tx(`Aquí tu contenido rinde ${Math.round((r - 1) * 100)}% más que tu promedio. Publica aquí lo más importante.${unsure}`, `Your content performs ${Math.round((r - 1) * 100)}% above your average here. Post your most important content here.${unsure}`) };
  if (r >= 0.95) return { label: tx("Buen horario", "Good time slot"), tone: "bg-sana/10 text-sana", text: tx(`Rinde en línea con tu promedio. Es una opción segura.${unsure}`, `Performs in line with your average. A safe choice.${unsure}`) };
  if (r >= 0.7) return { label: tx("Horario regular", "Average time slot"), tone: "bg-ambar/20 text-ambar-dark", text: tx(`Rinde ${Math.round((1 - r) * 100)}% por debajo de tu promedio. Úsalo solo si no tienes otra opción.${unsure}`, `Performs ${Math.round((1 - r) * 100)}% below your average. Use it only if you have no other option.${unsure}`) };
  return { label: tx("Mal horario", "Poor time slot"), tone: "bg-quemada/10 text-quemada", text: tx(`Rinde ${Math.round((1 - r) * 100)}% menos que tu promedio. Mejor mueve tus publicaciones a otra franja.${unsure}`, `Performs ${Math.round((1 - r) * 100)}% below your average. Better move your posts to another time slot.${unsure}`) };
}

function BestTimesCard({ timing }) {
  const slots = bestSlots(timing, 2);
  const [sel, setSel] = useState(null);
  const heatmap = timing?.heatmap || [];
  const withData = heatmap.filter((c) => c.count > 0);
  const avg = withData.reduce((s, c) => s + c.avgER * c.count, 0) / Math.max(1, withData.reduce((s, c) => s + c.count, 0));
  const hours = [...new Set(heatmap.map((c) => c.hourFrom))].sort((x, y) => x - y);
  const cell = sel ? heatmap.find((c) => `${c.day}|${c.rangeId}` === sel) : null;
  const endOf = (from) => hours.find((h) => h > from) ?? 24;
  const hh = (h) => `${String(h).padStart(2, "0")}:00`;
  const v = sel ? slotVerdict(cell, avg) : null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Clock size={17} className="text-ambar-dark" /> {tx("Mejores momentos para publicar", "Best times to post")}</h2>
        {slots.length > 0 && <p className="text-[11px] text-slate-500">{tx(`${slots.map((s) => s.day).join(" y ")} de ${slots[0].hours.replace(" – ", " a ")} h son tus momentos más fuertes.`, `${slots.map((s) => s.day).join(" and ")} from ${slots[0].hours.replace(" – ", " to ")} are your strongest times.`)}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <div>
          <MiniHeatmap timing={timing} selected={sel} onSelect={setSel} />
          <p className="mt-2 text-[10px] text-slate-400 no-print">{tx("Toca un cuadro para ver cómo rinde ese horario.", "Tap a cell to see how that time slot performs.")}</p>
        </div>
        {sel ? (
          <div key={sel} className="animate-fadein rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{tx("Horario seleccionado", "Selected time slot")}</p>
            <p className="mt-0.5 text-lg font-extrabold leading-tight text-slate-900">{tx(DAY_FULL_ES, DAY_FULL_EN)[cell?.day] || ""}</p>
            <p className="text-base font-bold text-slate-700">{cell ? `${hh(cell.hourFrom)} – ${hh(endOf(cell.hourFrom))}` : ""}</p>
            <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-extrabold ${v.tone}`}>{v.label}</span>
            {cell?.count > 0 && (
              <p className="mt-2 text-xs text-slate-600">
                Engagement <b>{fmtPct(cell.avgER)}</b> {tx("vs. tu promedio", "vs. your average")} {fmtPct(avg)} · {cell.count} {cell.count === 1 ? tx("publicación", "post") : tx("publicaciones", "posts")}
              </p>
            )}
            <p className="mt-1.5 text-[11px] leading-snug text-slate-500">{v.text}</p>
            <button onClick={() => setSel(null)} className="mt-2 text-[11px] font-bold text-slate-500 hover:text-slate-800 no-print">{tx("← Ver mejores horarios", "← View best times")}</button>
          </div>
        ) : (
          <div className="rounded-xl bg-marfil/70 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800"><Star size={12} className="text-ambar-dark" fill="#E8A33D" /> {tx("Mejores horarios", "Best times")}</p>
            {slots.length ? slots.map((s) => (
              <p key={s.day + s.hours} className="mt-1 text-lg font-extrabold leading-tight text-slate-900">{s.day} {s.hours}</p>
            )) : <p className="mt-1 text-sm text-slate-500">{tx("Publica más para detectarlos.", "Post more to detect them.")}</p>}
            <p className="mt-2 text-[11px] leading-snug text-slate-500">{tx("Basado en el engagement promedio por día y franja horaria", "Based on average engagement by day and time slot")}{timing?.timeZone ? ` (${timing.timeZone})` : ""}.</p>
          </div>
        )}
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
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><ListChecks size={17} /> {tx("Avance del plan", "Plan progress")}</h2>
          <span className="text-xs text-slate-500">{tx(`${p.done} de ${total} acciones`, `${p.done} of ${total} actions`)}</span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-ambar transition-[width] duration-700" style={{ width: `${p.pct}%` }} />
          </div>
          <span className="text-sm font-extrabold text-slate-900">{p.pct}%</span>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">{total ? tx("Implementa las acciones recomendadas y acelera tu crecimiento.", "Implement the recommended actions and speed up your growth.") : tx("Genera el análisis para tener tu plan de acción.", "Generate the analysis to get your action plan.")}</p>
      </div>
      <button onClick={onPlan} className="flex items-center gap-2 rounded-lg bg-ambar px-4 py-2.5 text-sm font-extrabold text-carbon hover:brightness-95 no-print">
        {p.done ? tx("Continuar plan", "Continue plan") : tx("Empezar plan", "Start plan")} <ArrowRight size={15} />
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
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900"><Flame size={17} className="text-quemada" /> {tx(`Top contenido ${label}`, `Top content ${label}`)}</h2>
        <button onClick={onAll} className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline no-print">{tx("Ver todos", "View all")} <ArrowRight size={13} /></button>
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
                  {p.vsMean >= 0 ? "+" : ""}{p.vsMean}% {tx("vs. media", "vs. avg")}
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
export default function HomePage({ a, profile, isDemo, running, onStop, onAnalyze, setTab, range = "50" }) {
  const [metric, setMetric] = useState("salud");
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

  // Una palabra por metrica. ER y reach rate vienen evaluados contra el rango
  // sano de cuentas de este tamaño; alcance por su tendencia; seguidores por el neto.
  const RANGE_STATUS = { excelente: { label: tx("Excelente", "Excellent"), tone: "bueno" }, sano: { label: tx("Sano", "Healthy"), tone: "bueno" }, bajo: { label: tx("Bajo", "Low"), tone: "malo" } };
  const rangeTxt = (ind) => (Array.isArray(ind?.healthyRange) ? tx(` Para cuentas de tu tamaño, lo sano es entre ${ind.healthyRange[0]}% y ${ind.healthyRange[1]}%.`, ` For accounts your size, healthy is between ${ind.healthyRange[0]}% and ${ind.healthyRange[1]}%.`) : "");
  const reachTrendHealth = a.breakdown?.reachTrend ? 100 - a.breakdown.reachTrend.score : null;
  const alcanceStatus = reachTrendHealth == null ? null : reachTrendHealth >= 67 ? { label: tx("Sano", "Healthy"), tone: "bueno" } : reachTrendHealth >= 34 ? { label: tx("Bajando", "Declining"), tone: "medio" } : { label: tx("Cayendo", "Dropping"), tone: "malo" };
  const seguidoresStatus = last30 == null ? null : last30 > 0 ? { label: tx("Creciendo", "Growing"), tone: "bueno" } : last30 === 0 ? { label: tx("Estable", "Stable"), tone: "medio" } : { label: tx("Bajando", "Declining"), tone: "malo" };

  const sideCards = (
    <>
      <DecisionCard diagnostico={diagnostico} onPlan={() => setTab("plan")} onRun={running ? null : onAnalyze} isDemo={isDemo} />
      <BestTimesCard timing={a.contentIntelligence?.timing} />
      <PlanProgressCard categorization={categorization} username={profile?.username} onPlan={() => setTab("plan")} />
    </>
  );

  return (
    <div className="space-y-5">
      <AiActionsBar aiStatus={a.aiStatus} isDemo={isDemo} running={running} onStop={onStop} onAnalyze={onAnalyze} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat selected={metric === "salud"} onSelect={() => setMetric("salud")} icon={Activity} tone={a.zone === "verde" ? "bg-sana/15 text-sana" : a.zone === "rojo" ? "bg-quemada/10 text-quemada" : "bg-ambar/20 text-ambar-dark"} label={tx("Salud de la cuenta", "Account health")} value={<>{healthScore(a.burnIndex)}<span className={`text-sm font-bold ${metric === "salud" ? "text-white/50" : "text-slate-400"}`}>/100</span></>} status={{ label: (HEALTH[a.zone] || HEALTH.amarillo).label, tone: a.zone === "verde" ? "bueno" : a.zone === "rojo" ? "malo" : "medio" }} visual={<span className={metric === "salud" ? "text-white" : "text-slate-800"}><MiniGauge value={healthScore(a.burnIndex)} info={tx("Resume en un número de 0 a 100 cómo está tu cuenta: tendencia y tasa de alcance, engagement, guardados y compartidos, constancia al publicar y hashtags. 100 = muy sana; menos de 34 = quemada.", "Sums up your account in one number from 0 to 100: reach trend and rate, engagement, saves and shares, posting consistency and hashtags. 100 = very healthy; below 34 = burned out.")} /></span>} />
        <Stat selected={metric === "seguidores"} onSelect={() => setMetric("seguidores")} icon={Users} tone="bg-blue-50 text-blue-600" label={tx("Seguidores", "Followers")} value={fmtInt(profile?.followersCount)} delta={last30 != null ? last30 : null} deltaLabel={last30 != null ? tx(`${fmtInt(Math.abs(last30))} en 30 días`, `${fmtInt(Math.abs(last30))} in 30 days`) : null} spark={followersSpark.length > 1 ? followersSpark : ordered.map((p) => p.insights.reach)} color="#2563EB" status={seguidoresStatus} info={tx("Tus seguidores hoy y cuántos ganaste o perdiste en los últimos 30 días.", "Your followers today and how many you gained or lost in the last 30 days.")} />
        <Stat selected={metric === "engagement"} onSelect={() => setMetric("engagement")} icon={Heart} tone="bg-red-50 text-red-500" label="Engagement" value={fmtPct(a.stats.avgEngagementRate)} delta={erIndicator?.trendPct} spark={ordered.map((p) => p.engagementRate ?? 0)} color="#2563EB" status={RANGE_STATUS[erIndicator?.status]} info={tx(`De las personas que vieron tus publicaciones, qué porcentaje interactuó (me gusta, comentarios, guardados o compartidos).${rangeTxt(erIndicator)}`, `Of the people who saw your posts, the percentage who interacted (likes, comments, saves or shares).${rangeTxt(erIndicator)}`)} />
        <Stat selected={metric === "reach_rate"} onSelect={() => setMetric("reach_rate")} icon={BarChart3} tone="bg-blue-50 text-blue-600" label="Reach rate" value={fmtPct(a.stats.reachRate * 100)} delta={reachIndicator?.trendPct} spark={profile?.followersCount ? ordered.map((p) => (p.insights.reach / profile.followersCount) * 100) : []} color="#2563EB" status={RANGE_STATUS[reachIndicator?.status]} info={tx(`Qué porcentaje de tus seguidores alcanza, en promedio, cada publicación.${rangeTxt(reachIndicator)}`, `The percentage of your followers each post reaches, on average.${rangeTxt(reachIndicator)}`)} />
        <Stat selected={metric === "alcance"} onSelect={() => setMetric("alcance")} icon={Eye} tone="bg-blue-50 text-blue-600" label={tx("Alcance medio", "Avg. reach")} value={fmtInt(a.stats.meanReach)} sub={tx("por publicación", "per post")} spark={ordered.map((p) => p.insights.reach)} color="#2563EB" status={alcanceStatus} info={tx("Cuántas cuentas distintas ven, en promedio, cada publicación. El estado dice si tu alcance reciente viene subiendo o cayendo frente a tus publicaciones anteriores.", "How many unique accounts see each post, on average. The status shows whether your recent reach is rising or falling compared to your earlier posts.")} />
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        <div className="space-y-5 xl:col-span-3">
          <GrowthCard range={range} growth={a.growth} posts={a.posts} stats={a.stats} profile={profile} mode={metric} setMode={setMetric} strongest={strongest} health={{ burnIndex: a.burnIndex, zone: a.zone, diagnosis: a.diagnosis, breakdown: a.breakdown, lockedAlerts: a.lockedAlerts }} spikes={a.spikes} onDiagnosis={() => setTab("diagnostico_ia")} />
          <TopContent posts={a.posts} meanReach={a.stats.meanReach} onAll={() => setTab("publicaciones")} />
        </div>
        <div className="space-y-5 xl:col-span-2">{sideCards}</div>
      </div>

      {/* Lectura de la semana + salud de la cuenta: al final, despues de los numeros. */}
      <MomentumBanner momentum={momentum} onDiagnosis={() => setTab("diagnostico_ia")} onPlan={() => setTab("plan")} />
    </div>
  );
}
