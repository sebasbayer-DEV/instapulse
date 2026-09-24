// Biblioteca "Ideas": todos los guiones generados por el botón Adaptar,
// con su estado de producción (nuevo / en producción / publicado / descartado).
import { useEffect, useState } from "react";
import { Trash2, ChevronRight, ExternalLink, Loader2, Inbox, CalendarCheck } from "lucide-react";
import { getIdeas, updateIdea, deleteIdea, thumbUrl, fmtViews, ESTADO_LABEL, ESTADO_CHIP, LANG_FLAG } from "../../lib/viralApi.js";
import ScriptView from "./ScriptView.jsx";
import { tx, locale } from "../../lib/i18n.js";

const FILTROS = ["todos", "nuevo", "produccion", "publicado", "descartado"];
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: "2-digit", month: "short" }) : "");

export default function IdeasLibrary({ refreshToken, onCountsChange, timing }) {
  const [ideas, setIdeas] = useState(null);
  const [counts, setCounts] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    getIdeas(filtro)
      .then((r) => {
        if (!alive) return;
        setIdeas(r.ideas);
        setCounts(r.counts);
        onCountsChange?.(r.counts);
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [filtro, refreshToken]); // eslint-disable-line react-hooks/exhaustive-deps

  const setEstado = async (id, estado) => {
    setBusy(id);
    try {
      const r = await updateIdea(id, { estado });
      setCounts(r.counts);
      onCountsChange?.(r.counts);
      // Si el filtro activo ya no incluye esta idea, se saca de la lista.
      setIdeas((list) =>
        filtro === "todos" ? list.map((i) => (i.id === id ? r.idea : i)) : list.filter((i) => i.id !== id)
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (id) => {
    setBusy(id);
    try {
      const r = await deleteIdea(id);
      setCounts(r.counts);
      onCountsChange?.(r.counts);
      setIdeas((list) => list.filter((i) => i.id !== id));
      if (openId === id) setOpenId(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  if (error) {
    return <div className="rounded-2xl border border-quemada/40 bg-quemada/10 p-5 text-sm text-slate-700">{error}</div>;
  }
  if (!ideas) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
        <Loader2 size={16} className="animate-spin" /> {tx("Cargando ideas…", "Loading ideas…")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filtros por estado */}
      <div className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button
            key={f}
            onClick={() => setFiltro(f)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              filtro === f ? "bg-accent text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {f === "todos" ? tx("Todas", "All") : ESTADO_LABEL[f]}
            {counts && <span className="ml-1.5 opacity-70">{f === "todos" ? counts.total : counts[f]}</span>}
          </button>
        ))}
      </div>

      {!ideas.length && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Inbox size={28} className="text-slate-300" />
          <p className="text-sm text-slate-500">
            {filtro === "todos"
              ? tx(
                  "Todavía no adaptaste ningún video. Buscá en el radar y apretá “Adaptar” — lo que adaptes queda acá para siempre, también después de mandarlo al planificador.",
                  "You haven't adapted any videos yet. Search the radar and hit “Adapt” — whatever you adapt stays here for good, even after you send it to the planner."
                )
              : tx(`No hay ideas en estado “${ESTADO_LABEL[filtro]}”.`, `No ideas with status “${ESTADO_LABEL[filtro]}”.`)}
          </p>
        </div>
      )}

      <div className="space-y-3">
        {ideas.map((idea) => {
          const open = openId === idea.id;
          const thumb = thumbUrl(idea.source?.thumbnailUrl);
          return (
            <article key={idea.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-start gap-3 p-3">
                <button
                  onClick={() => setOpenId(open ? null : idea.id)}
                  className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100"
                >
                  {thumb ? (
                    <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                      {tx("sin portada", "no cover")}
                    </div>
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <button onClick={() => setOpenId(open ? null : idea.id)} className="block w-full text-left">
                    <h3 className="truncate text-sm font-extrabold text-slate-900">{idea.guion?.titulo || tx("Sin título", "Untitled")}</h3>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-500">{idea.guion?.hook}</p>
                  </button>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    <span className={`rounded-full px-2 py-0.5 font-bold ${ESTADO_CHIP[idea.estado]}`}>
                      {ESTADO_LABEL[idea.estado]}
                    </span>
                    <span>{fmtDate(idea.createdAt)}</span>
                    {idea.source?.views > 0 && (
                      <span>
                        {LANG_FLAG[idea.source.queryLang] || "🌐"} {tx(`original: ${fmtViews(idea.source.views)} vistas`, `original: ${fmtViews(idea.source.views)} views`)}
                      </span>
                    )}
                    {idea.source?.fitScore != null && <span>fit {idea.source.fitScore}</span>}
                    {/* Ya está en el calendario: la idea no se va de acá al
                        planificarla, se marca. */}
                    {idea.planItemId && (
                      <span className="flex items-center gap-1 rounded-full bg-sana/15 px-2 py-0.5 font-bold text-emerald-700">
                        <CalendarCheck size={11} />
                        {tx("En el planificador", "In the planner")}
                        {idea.planFecha && ` · ${new Date(`${idea.planFecha}T12:00:00`).toLocaleDateString(locale(), { day: "2-digit", month: "short" })}`}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {/* El video del que salió la idea: es lo que más se vuelve a
                      mirar mientras se graba, así que va como botón y no como
                      un enlace perdido entre las métricas. */}
                  {idea.source?.url && (
                    <a
                      href={idea.source.url}
                      target="_blank"
                      rel="noreferrer"
                      title={tx("Abrir el video original en el que se basa esta idea", "Open the original video this idea is based on")}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-accent hover:text-accent"
                    >
                      <ExternalLink size={13} /> {tx("Ver original", "View original")}
                    </a>
                  )}
                  <select
                    value={idea.estado}
                    onChange={(e) => setEstado(idea.id, e.target.value)}
                    disabled={busy === idea.id}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 outline-none"
                  >
                    {Object.entries(ESTADO_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => remove(idea.id)}
                    disabled={busy === idea.id}
                    title={tx("Eliminar idea", "Delete idea")}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-quemada/10 hover:text-quemada"
                  >
                    <Trash2 size={14} />
                  </button>
                  <button
                    onClick={() => setOpenId(open ? null : idea.id)}
                    className={`rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 ${open ? "rotate-90" : ""}`}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {open && (
                <div className="border-t border-slate-100 bg-slate-50 p-4">
                  <ScriptView
                    adaptation={idea}
                    idea={idea}
                    timing={timing}
                    onUpdated={async (patch, yaActualizada) => {
                      // `yaActualizada` viene de la revisión con IA (el
                      // backend ya guardó); `patch` viene de una edición manual.
                      const nueva = yaActualizada || (await updateIdea(idea.id, patch)).idea;
                      setIdeas((list) => list.map((x) => (x.id === idea.id ? nueva : x)));
                      return nueva;
                    }}
                    onSentToPlanner={(r) => {
                      setCounts(r.counts);
                      onCountsChange?.(r.counts);
                      setIdeas((list) => list.map((x) => (x.id === idea.id ? r.idea : x)));
                    }}
                  />
                  {idea.transcript && (
                    <details className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                      <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-slate-500">
                        {tx("Transcripción del original", "Original transcript")} ({idea.transcriptSource})
                      </summary>
                      <p className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                        {idea.transcript}
                      </p>
                    </details>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
