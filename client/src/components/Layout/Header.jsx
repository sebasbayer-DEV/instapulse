// Header del dashboard: identidad de cuenta, rango de fechas real, refresco y menu de acciones.
import { useState } from "react";
import { Calendar, RefreshCw, MoreHorizontal, Mic, Sparkles, Lightbulb, Printer } from "lucide-react";

function MenuItem({ icon: Icon, label, onClick, disabled, tone = "text-slate-700" }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-slate-100 disabled:opacity-40 ${tone}`}
    >
      <Icon size={16} />
      {label}
    </button>
  );
}

export default function Header({
  profile,
  isDemo,
  dateRangeLabel,
  loading,
  onRefresh,
  demoChecked,
  onToggleDemo,
  transcribing,
  onTranscribe,
  categorizing,
  onCategorize,
  ideating,
  onIdeas,
  onPrint,
  banner,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeAnd = (fn) => () => {
    setMenuOpen(false);
    fn?.();
  };

  return (
    <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-4 backdrop-blur sm:px-6 lg:px-8 print-card">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">InstaPulse</h1>
        {profile && (
          <p className="text-sm text-slate-600">
            @{profile.username} · {profile.followersCount?.toLocaleString("es")} seguidores · {profile.mediaCount}{" "}
            publicaciones
            {isDemo && <span className="ml-2 rounded bg-alerta/20 px-2 py-0.5 text-xs font-bold text-alerta">DEMO</span>}
          </p>
        )}
      </div>

      <div className="no-print flex items-center gap-2">
        {dateRangeLabel && (
          <span className="hidden items-center gap-1.5 rounded-lg border border-slate-300 bg-white shadow-sm px-3 py-2 text-xs font-medium text-slate-600 sm:flex">
            <Calendar size={14} className="text-slate-500" />
            {dateRangeLabel}
          </span>
        )}

        <button
          onClick={onRefresh}
          disabled={loading || demoChecked}
          className="flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-accent-dark disabled:opacity-40"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          {loading ? "Actualizando…" : "Actualizar datos"}
        </button>

        <button
          onClick={onPrint}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          title="Descarga el informe más completo posible (todas las secciones) en PDF"
        >
          <Printer size={15} />
          <span className="hidden sm:inline">Descargar informe</span>
        </button>

        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="relative z-20 flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white shadow-sm text-slate-600 hover:bg-slate-100"
            aria-label="Más acciones"
          >
            <MoreHorizontal size={18} />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 z-20 mt-2 w-64 space-y-1 rounded-xl border border-slate-200 bg-white shadow-sm p-2 shadow-xl">
                <label className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                  Modo demo
                  <input type="checkbox" checked={demoChecked} onChange={onToggleDemo} className="accent-accent" />
                </label>
                <div className="my-1 h-px bg-slate-100" />
                <MenuItem
                  icon={Mic}
                  label={transcribing ? "Transcribiendo…" : "Transcribir videos"}
                  onClick={closeAnd(onTranscribe)}
                  disabled={transcribing || demoChecked}
                />
                <MenuItem
                  icon={Sparkles}
                  label={categorizing ? "Analizando…" : "Analizar con IA"}
                  onClick={closeAnd(onCategorize)}
                  disabled={categorizing || demoChecked}
                />
                <MenuItem
                  icon={Lightbulb}
                  label={ideating ? "Generando…" : "Generar ideas"}
                  onClick={closeAnd(onIdeas)}
                  disabled={ideating || demoChecked}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {banner && <div className="basis-full">{banner}</div>}
    </header>
  );
}
