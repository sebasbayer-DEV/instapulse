// Header del dashboard. Cada pestaña le pasa su `page` (título, subtítulo,
// segmentos, acción principal); si no, muestra la identidad de la cuenta.
import LangToggle from "../Shared/LangToggle.jsx";
import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronDown, Check, RefreshCw, Loader2, Lock } from "lucide-react";
import { openUpgrade } from "../../lib/upgrade.js";
import { tx, locale } from "../../lib/i18n.js";

// Periodo que se analiza. "Ultimas 50" es el valor por defecto (y lo que la IA
// analiza siempre); los rangos por fecha traen todas las publicaciones del periodo.
// label/hint son getters: se leen en el idioma actual cada vez.
export const RANGES = [
  { id: "50", get label() { return tx("Últimas 50 publicaciones", "Last 50 posts"); }, get hint() { return tx("Por defecto", "Default"); } },
  { id: "7d", get label() { return tx("Últimos 7 días", "Last 7 days"); } },
  { id: "14d", get label() { return tx("Últimos 14 días", "Last 14 days"); } },
  { id: "30d", get label() { return tx("Últimos 30 días", "Last 30 days"); } },
  { id: "90d", get label() { return tx("Últimos 90 días", "Last 90 days"); } },
  { id: "180d", get label() { return tx("Últimos 6 meses", "Last 6 months"); } },
  { id: "365d", get label() { return tx("Último año", "Last year"); } },
];

// Rangos que en Free no se pueden abrir (más de 50 publicaciones).
const PRO_RANGES = new Set(["90d", "180d", "365d"]);

function RangePicker({ range, onChange, dates, postCount, disabled, plan }) {
  const locked = plan?.enabled && plan?.tier === "free";
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const custom = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(String(range || ""));
  const current = RANGES.find((r) => r.id === String(range)) || (custom ? { id: "custom", label: tx("Personalizado", "Custom") } : RANGES[0]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const [from, setFrom] = useState(custom?.[1] || "");
  const [to, setTo] = useState(custom?.[2] || today);
  const fmt = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "short", year: d.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric" });
  const buttonLabel = custom ? `${fmt(custom[1])} – ${fmt(custom[2])}` : dates;
  const validCustom = from && to && from <= to && to <= today;
  return (
    <div ref={ref} className="relative hidden sm:block">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
        title={current.label}
      >
        <Calendar size={15} className="text-slate-500" />
        {buttonLabel}
        <ChevronDown size={14} className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1.5 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl animate-fadein">
          <p className="px-3 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">{tx("Periodo a analizar", "Period to analyze")}</p>
          {RANGES.map((r) => {
            const active = r.id === current.id;
            const pro = locked && PRO_RANGES.has(r.id);
            return (
              <button
                key={r.id}
                onClick={() => {
                  setOpen(false);
                  if (pro) return openUpgrade(tx(`«${r.label}» es parte de Pro.`, `“${r.label}” is part of Pro.`));
                  onChange?.(r.id, r.label);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${active ? "bg-slate-100 font-bold text-slate-900" : "text-slate-700 hover:bg-slate-50"}`}
              >
                <span>
                  {r.label}
                  {r.hint && <span className="ml-1.5 rounded-full bg-ambar/20 px-1.5 py-0.5 text-[10px] font-extrabold text-ambar-dark">{r.hint}</span>}
                  {pro && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-carbon px-1.5 py-0.5 text-[10px] font-extrabold text-ambar"><Lock size={9} /> Pro</span>}
                </span>
                {active && <Check size={15} className="text-ambar-dark" />}
              </button>
            );
          })}
          <div className={`mt-1 rounded-lg border px-3 py-2.5 ${current.id === "custom" ? "border-ambar/60 bg-ambar/5" : "border-slate-100"}`}>
            <p className="text-xs font-bold text-slate-700">{tx("Personalizado", "Custom")}</p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <input type="date" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs" aria-label={tx("Desde", "From")} />
              <span className="text-xs text-slate-400">{tx("a", "to")}</span>
              <input type="date" value={to} min={from || undefined} max={today} onChange={(e) => setTo(e.target.value)} className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs" aria-label={tx("Hasta", "To")} />
            </div>
            <button
              disabled={!validCustom}
              onClick={() => {
                setOpen(false);
                if (locked) return openUpgrade(tx("Los periodos personalizados son parte de Pro.", "Custom periods are part of Pro."));
                onChange?.(`${from}_${to}`, tx(`del ${fmt(from)} al ${fmt(to)}`, `from ${fmt(from)} to ${fmt(to)}`));
              }}
              className="mt-2 w-full rounded-md bg-carbon py-1.5 text-xs font-bold text-white hover:bg-accent-dark disabled:opacity-40"
            >
              {tx("Ver este periodo", "View this period")}
            </button>
          </div>
          <p className="px-3 pb-1.5 pt-2 text-[11px] leading-snug text-slate-500">
            {postCount != null ? tx(`Ahora: ${postCount} publicaciones en el periodo. `, `Now: ${postCount} posts in this period. `) : ""}
            {tx(
              "Los análisis con IA siempre usan tus últimas 50 publicaciones. Los seguidores día a día solo existen de los últimos 30 días (límite de Instagram).",
              "AI analyses always use your last 50 posts. Daily follower data only exists for the last 30 days (Instagram limit)."
            )}
          </p>
        </div>
      )}
    </div>
  );
}

export default function Header({
  profile, isDemo, dateRangeLabel, loading, onRefresh, demoChecked, onToggleDemo, range, onRangeChange, postCount, plan,
  categorizing, onCategorize, ideating, onIdeas, onPrint, banner,
  page = {},
}) {

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8 print-card">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-extrabold text-slate-900 sm:text-2xl">{page.title || "Creator Pulse"}</h1>
        {page.subtitle && <p className="text-sm text-slate-500">{page.subtitle}</p>}
        {profile && (
          <p className="text-xs text-slate-500">
            @{profile.username} · {profile.followersCount?.toLocaleString(locale())} {tx("seguidores", "followers")} · {profile.mediaCount} {tx("publicaciones", "posts")}
            {isDemo && <span className="ml-2 rounded bg-alerta/20 px-2 py-0.5 text-[10px] font-bold text-alerta">DEMO</span>}
          </p>
        )}
      </div>

      <div className="no-print flex flex-wrap items-center gap-2">
        {page.segments && (
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {page.segments.map((s) => (
              <button key={s.id} onClick={() => page.onSegment?.(s.id)} className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${page.activeSegment === s.id ? "bg-carbon text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                {s.label}
              </button>
            ))}
          </div>
        )}

        {page.date ? (
          <span className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm sm:flex">
            <Calendar size={15} className="text-slate-500" />
            {page.date}
          </span>
        ) : (
          dateRangeLabel && <RangePicker range={range} onChange={onRangeChange} dates={dateRangeLabel} postCount={postCount} disabled={loading} plan={plan} />
        )}

        {!isDemo && onRefresh && (
          <button
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl bg-accent px-3.5 py-2 text-sm font-bold text-white transition hover:bg-accent-dark disabled:opacity-40"
            title={tx("Trae de Instagram tus datos más recientes", "Fetch your latest data from Instagram")}
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
            <span className="hidden sm:inline">{loading ? tx("Actualizando…", "Updating…") : tx("Actualizar datos", "Refresh data")}</span>
          </button>
        )}

        {page.chip && (
          <span className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm lg:flex">
            <span className="h-2 w-2 rounded-full bg-sana" /> {page.chip}
          </span>
        )}

        <LangToggle className="hidden sm:flex" />

      </div>

      {banner && <div className="basis-full">{banner}</div>}
    </header>
  );
}
