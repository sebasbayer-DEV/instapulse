// Dashboard de tendencias: los temas de la búsqueda agrupados por clúster
// semántico. El flag 🔥 marca los que están fuertes afuera y todavía flojos
// en español — que es donde está la ventaja de llegar temprano.
import { Flame, TrendingUp, Languages, Sparkles } from "lucide-react";
import { fmtViews, LANG_FLAG, LANG_NAME } from "../../lib/viralApi.js";
import { tx } from "../../lib/i18n.js";

function Bar({ pct, tone = "bg-accent" }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
    </div>
  );
}

export default function TrendsDashboard({ trends, items, onOpenVideo }) {
  const clusters = trends?.clusters || [];

  if (!clusters.length) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {tx("Corré una búsqueda para ver los clústeres de tendencias.", "Run a search to see the trend clusters.")}
      </div>
    );
  }

  const maxViews = Math.max(...clusters.map((c) => c.totalViews), 1);
  const byId = new Map((items || []).map((i) => [i.id, i]));
  const oportunidades = clusters.filter((c) => c.noExplotaEnEspanol).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <Sparkles size={18} className="text-accent" />
        <div className="text-sm text-slate-700">
          <b>{clusters.length}</b> {tx("temas calientes esta semana", "hot topics this week")}
          {oportunidades > 0 && (
            <>
              {" · "}
              <b className="text-amber-600">{oportunidades}</b> {tx("todavía sin explotar en español", "still untapped in Spanish")}
            </>
          )}
        </div>
        {trends.degraded && (
          <span className="ml-auto text-xs text-slate-400">
            {tx(
              "Agrupado sin IA (falta OPENAI_API_KEY): los clústeres son literales.",
              "Grouped without AI (OPENAI_API_KEY missing): clusters are literal."
            )}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {clusters.map((c) => (
          <article
            key={c.nombre}
            className={`rounded-2xl border bg-white p-4 shadow-sm ${
              c.noExplotaEnEspanol ? "border-alerta/50 ring-1 ring-alerta/20" : "border-slate-200"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900">{c.nombre}</h3>
                {c.descripcion && <p className="mt-0.5 text-xs leading-snug text-slate-500">{c.descripcion}</p>}
              </div>
              {c.noExplotaEnEspanol && (
                <span
                  title={tx(
                    "Fuerte en otros idiomas y casi sin presencia en búsquedas en español: ventana para llegar primero.",
                    "Strong in other languages and barely present in Spanish searches: a window to get there first."
                  )}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-alerta/15 px-2.5 py-1 text-[11px] font-bold text-amber-700"
                >
                  <Flame size={12} /> {tx("Aún no explota en español", "Not big in Spanish yet")}
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-lg font-extrabold text-slate-900">{fmtViews(c.totalViews)}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400">{tx("vistas totales", "total views")}</div>
              </div>
              <div>
                <div className="text-lg font-extrabold text-slate-900">{c.videos}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400">{tx("videos", "videos")}</div>
              </div>
              <div>
                <div className={`text-lg font-extrabold ${c.avgFit >= 60 ? "text-emerald-600" : "text-slate-900"}`}>
                  {c.avgFit}
                </div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400">{tx("fit promedio", "avg. fit")}</div>
              </div>
            </div>

            <div className="mt-3">
              <Bar pct={(c.totalViews / maxViews) * 100} tone={c.noExplotaEnEspanol ? "bg-alerta" : "bg-accent"} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
              <Languages size={12} className="text-slate-400" />
              {c.idiomas.map((l) => (
                <span
                  key={l.code}
                  title={tx(
                    `${l.n} videos encontrados buscando en ${LANG_NAME[l.code] || l.code}`,
                    `${l.n} videos found searching in ${LANG_NAME[l.code] || l.code}`
                  )}
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    l.code === "es" ? "bg-sana/15 text-emerald-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {LANG_FLAG[l.code] || "🌐"} {l.n}
                </span>
              ))}
              <span className="ml-auto flex items-center gap-1 text-slate-400">
                <TrendingUp size={11} /> {fmtViews(c.avgVelocity)}/{tx("día", "day")}
              </span>
            </div>

            {/* Top videos del clúster */}
            {c.topVideoIds?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                {c.topVideoIds.map((id) => {
                  const v = byId.get(id);
                  if (!v) return null;
                  return (
                    <button
                      key={id}
                      onClick={() => onOpenVideo(v)}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200"
                    >
                      {LANG_FLAG[v.queryLang]} {fmtViews(v.views)}
                      <span className="text-slate-400">fit {v.fitScore ?? "—"}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
