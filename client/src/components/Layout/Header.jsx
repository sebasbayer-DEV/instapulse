// Header del dashboard. Cada pestaña le pasa su `page` (título, subtítulo,
// segmentos, acción principal); si no, muestra la identidad de la cuenta.
import LangToggle from "../Shared/LangToggle.jsx";
import { useEffect, useRef, useState } from "react";
import { Calendar, RefreshCw, MoreHorizontal, Mic, Sparkles, Lightbulb, Download, Loader2, ChevronDown, Check } from "lucide-react";

// Periodo que se analiza. "Ultimas 50" es el valor por defecto (y lo que la IA
// analiza siempre); los rangos por fecha traen todas las publicaciones del periodo.
export const RANGES = [
  { id: "50", label: "Últimas 50 publicaciones", hint: "Por defecto" },
  { id: "7d", label: "Últimos 7 días" },
  { id: "14d", label: "Últimos 14 días" },
  { id: "30d", label: "Últimos 30 días" },
  { id: "90d", label: "Últimos 90 días" },
  { id: "180d", label: "Últimos 6 meses" },
  { id: "365d", label: "Último año" },
];

function RangePicker({ range, onChange, dates, postCount, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const custom = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(String(range || ""));
  const current = RANGES.find((r) => r.id === String(range)) || (custom ? { id: "custom", label: "Personalizado" } : RANGES[0]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const [from, setFrom] = useState(custom?.[1] || "");
  const [to, setTo] = useState(custom?.[2] || today);
  const fmt = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("es", { day: "numeric", month: "short", year: d.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric" });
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
          <p className="px-3 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">Periodo a analizar</p>
          {RANGES.map((r) => {
            const active = r.id === current.id;
            return (
              <button
                key={r.id}
                onClick={() => {
                  setOpen(false);
                  onChange?.(r.id, r.label);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${active ? "bg-slate-100 font-bold text-slate-900" : "text-slate-700 hover:bg-slate-50"}`}
              >
                <span>
                  {r.label}
                  {r.hint && <span className="ml-1.5 rounded-full bg-ambar/20 px-1.5 py-0.5 text-[10px] font-extrabold text-ambar-dark">{r.hint}</span>}
                </span>
                {active && <Check size={15} className="text-ambar-dark" />}
              </button>
            );
          })}
          <div className={`mt-1 rounded-lg border px-3 py-2.5 ${current.id === "custom" ? "border-ambar/60 bg-ambar/5" : "border-slate-100"}`}>
            <p className="text-xs font-bold text-slate-700">Personalizado</p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <input type="date" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs" aria-label="Desde" />
              <span className="text-xs text-slate-400">a</span>
              <input type="date" value={to} min={from || undefined} max={today} onChange={(e) => setTo(e.target.value)} className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs" aria-label="Hasta" />
            </div>
            <button
              disabled={!validCustom}
              onClick={() => {
                setOpen(false);
                onChange?.(`${from}_${to}`, `del ${fmt(from)} al ${fmt(to)}`);
              }}
              className="mt-2 w-full rounded-md bg-carbon py-1.5 text-xs font-bold text-white hover:bg-accent-dark disabled:opacity-40"
            >
              Ver este periodo
            </button>
          </div>
          <p className="px-3 pb-1.5 pt-2 text-[11px] leading-snug text-slate-500">
            {postCount != null ? `Ahora: ${postCount} publicaciones en el periodo. ` : ""}Los análisis con IA siempre usan tus últimas 50 publicaciones. Los seguidores día a día solo existen de los últimos 30 días (límite de Instagram).
          </p>
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, disabled, tone = "text-slate-700" }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-slate-100 disabled:opacity-40 ${tone}`}>
      <Icon size={16} />
      {label}
    </button>
  );
}

export default function Header({
  profile, isDemo, dateRangeLabel, loading, onRefresh, demoChecked, onToggleDemo, range, onRangeChange, postCount,
  transcribing, onTranscribe, categorizing, onCategorize, ideating, onIdeas, onPrint, banner,
  page = {},
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeAnd = (fn) => () => { setMenuOpen(false); fn?.(); };
  const primary = page.primary || { label: loading ? "Actualizando…" : "Actualizar datos", icon: RefreshCw, onClick: onRefresh, busy: loading, disabled: loading || demoChecked };
  const PIcon = primary.icon || RefreshCw;

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8 print-card">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-extrabold text-slate-900 sm:text-2xl">{page.title || "Creator Pulse"}</h1>
        {page.subtitle && <p className="text-sm text-slate-500">{page.subtitle}</p>}
        {profile && (
          <p className="text-xs text-slate-500">
            @{profile.username} · {profile.followersCount?.toLocaleString("es")} seguidores · {profile.mediaCount} publicaciones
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
          dateRangeLabel && <RangePicker range={range} onChange={onRangeChange} dates={dateRangeLabel} postCount={postCount} disabled={loading} />
        )}

        <button onClick={page.onDownload || onPrint} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50" title="Descargar en PDF">
          <Download size={15} />
          <span className="hidden sm:inline">{page.downloadLabel || "Descargar informe"}</span>
        </button>

        <button
          onClick={primary.onClick}
          disabled={primary.disabled || primary.busy}
          className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white transition hover:bg-accent-dark disabled:opacity-40"
        >
          {primary.busy ? <Loader2 size={15} className="animate-spin" /> : <PIcon size={15} />}
          {primary.label}
        </button>

        {page.chip && (
          <span className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm lg:flex">
            <span className="h-2 w-2 rounded-full bg-sana" /> {page.chip}
          </span>
        )}

        <LangToggle className="hidden sm:flex" />

        <div className="relative">
          <button onClick={() => setMenuOpen((v) => !v)} className="relative z-20 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-100" aria-label="Más acciones">
            <MoreHorizontal size={18} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 z-20 mt-2 w-64 space-y-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <label className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                  Modo demo
                  <input type="checkbox" checked={demoChecked} onChange={onToggleDemo} className="accent-accent" />
                </label>
                <div className="my-1 h-px bg-slate-100" />
                <MenuItem icon={RefreshCw} label={loading ? "Actualizando…" : "Actualizar datos"} onClick={closeAnd(onRefresh)} disabled={loading || demoChecked} />
                <MenuItem icon={Mic} label={transcribing ? "Transcribiendo…" : "Transcribir videos"} onClick={closeAnd(onTranscribe)} disabled={transcribing || demoChecked} />
                <MenuItem icon={Sparkles} label={categorizing ? "Analizando…" : "Generar análisis con IA"} onClick={closeAnd(onCategorize)} disabled={categorizing || demoChecked} />
                <MenuItem icon={Lightbulb} label={ideating ? "Generando…" : "Generar ideas"} onClick={closeAnd(onIdeas)} disabled={ideating || demoChecked} />
              </div>
            </>
          )}
        </div>
      </div>

      {banner && <div className="basis-full">{banner}</div>}
    </header>
  );
}
