// Header del dashboard. Cada pestaña le pasa su `page` (título, subtítulo,
// segmentos, acción principal); si no, muestra la identidad de la cuenta.
import { useState } from "react";
import { Calendar, RefreshCw, MoreHorizontal, Mic, Sparkles, Lightbulb, Download, Loader2 } from "lucide-react";

function MenuItem({ icon: Icon, label, onClick, disabled, tone = "text-slate-700" }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-slate-100 disabled:opacity-40 ${tone}`}>
      <Icon size={16} />
      {label}
    </button>
  );
}

export default function Header({
  profile, isDemo, dateRangeLabel, loading, onRefresh, demoChecked, onToggleDemo,
  transcribing, onTranscribe, categorizing, onCategorize, ideating, onIdeas, onPrint, banner,
  page = {},
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeAnd = (fn) => () => { setMenuOpen(false); fn?.(); };
  const primary = page.primary || { label: loading ? "Actualizando…" : "Actualizar datos", icon: RefreshCw, onClick: onRefresh, busy: loading, disabled: loading || demoChecked };
  const PIcon = primary.icon || RefreshCw;

  return (
    <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8 print-card">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-extrabold text-slate-900 sm:text-2xl">{page.title || "InstaPulse"}</h1>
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

        {(page.date || dateRangeLabel) && (
          <span className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm sm:flex">
            <Calendar size={15} className="text-slate-500" />
            {page.date || dateRangeLabel}
          </span>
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
