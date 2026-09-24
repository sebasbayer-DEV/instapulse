// ============================================================
//  Catálogo de hashtags por categoría, con rendimiento MEDIDO.
//
//  La definición y las mediciones viven en el servidor
//  (lib/viral/catalog.js): acá sólo se muestran.
//
//  Regla de diseño: en reposo esto es una lista de chips y nada más. La
//  medición (% útil, adaptables sobre traídos, videos de ejemplo) es la
//  prueba de que el hashtag sirve — pero mostrarla en todos a la vez
//  convierte la sección en un muro. Por eso cada hashtag la guarda detrás
//  de su propia flechita y sólo uno se abre a la vez.
//
//  Lo que NO está medido dice "sin medir", nunca un número inventado.
// ============================================================
import { useEffect, useState } from "react";
import { Hash, Check, ChevronDown, Lightbulb, Loader2, Activity, ExternalLink, HelpCircle } from "lucide-react";
import { getCatalog, measureCatalog, thumbUrl, fmtViews } from "../../lib/viralApi.js";
import { tx } from "../../lib/i18n.js";

// Semáforo del rendimiento medido: qué porcentaje de lo que trae el
// hashtag termina siendo usable para este creador.
function tonoDe(pct) {
  if (pct >= 10) return { punto: "bg-sana", chip: "bg-sana/15 text-emerald-700", label: tx("sirve", "works") };
  if (pct >= 5) return { punto: "bg-alerta", chip: "bg-alerta/15 text-amber-700", label: tx("regular", "so-so") };
  return { punto: "bg-quemada", chip: "bg-quemada/10 text-quemada", label: tx("no sirve", "doesn't work") };
}

// En reposo la medición es un punto de color: se lee de un vistazo y no
// suma texto. El número entero vive en el detalle.
function Punto({ m }) {
  if (!m) return <span className="h-1.5 w-1.5 shrink-0 rounded-full border border-slate-300" title={tx("Sin medir", "Not measured")} />;
  const t = tonoDe(m.pctUtil);
  return <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.punto}`} title={tx(`${m.pctUtil}% útil — ${t.label}`, `${m.pctUtil}% useful — ${t.label}`)} />;
}

function Medicion({ m }) {
  if (!m) return <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-400">{tx("sin medir", "not measured")}</span>;
  const t = tonoDe(m.pctUtil);
  return <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${t.chip}`}>{tx(`${m.pctUtil}% útil`, `${m.pctUtil}% useful`)}</span>;
}

// Los ejemplos son la prueba: sin esto el porcentaje es sólo un número.
function Ejemplos({ m }) {
  if (!m?.ejemplos?.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {m.ejemplos.map((e) => (
        <a
          key={e.url}
          href={e.url}
          target="_blank"
          rel="noreferrer"
          title={`${e.fitWhy || ""} — @${e.autor}`}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1 pl-1 pr-2 transition hover:border-accent/40"
        >
          {thumbUrl(e.thumbnailUrl) ? (
            <img src={thumbUrl(e.thumbnailUrl)} alt="" loading="lazy" className="h-8 w-6 rounded object-cover" />
          ) : (
            <span className="flex h-8 w-6 items-center justify-center rounded bg-slate-100 text-[8px] text-slate-400">—</span>
          )}
          <span className="text-[10px] leading-tight">
            <b className="block text-slate-800">{fmtViews(e.views)}</b>
            <span className="text-emerald-700">fit {e.fitScore}</span>
          </span>
          <ExternalLink size={9} className="text-slate-300" />
        </a>
      ))}
    </div>
  );
}

// Lo que estaba suelto al lado de cada chip: ahora sólo aparece cuando se
// pide, y con espacio para leerse.
function Detalle({ t }) {
  return (
    <div className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-700">{t.tag}</span>
        <Medicion m={t.medicion} />
        {t.medicion && (
          <span className="text-[10px] text-slate-500">
            {tx(
              `${t.medicion.adaptables} adaptables de ${t.medicion.traidos} traídos · ${t.medicion.sobreMinimo} sobre 1M`,
              `${t.medicion.adaptables} adaptable out of ${t.medicion.traidos} fetched · ${t.medicion.sobreMinimo} over 1M`
            )}
          </span>
        )}
      </div>
      {t.nota && <p className="mt-1 text-[11px] leading-snug text-slate-500">{t.nota}</p>}
      {!t.medicion && (
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          {tx(
            "Sin medir todavía: no sé cuánto de lo que trae te sirve. Medí la categoría para saberlo.",
            "Not measured yet: I don't know how much of what it brings is useful to you. Measure the category to find out."
          )}
        </p>
      )}
      <Ejemplos m={t.medicion} />
    </div>
  );
}

// Chip de hashtag: el nombre selecciona, la flechita abre la medición.
function TagChip({ t, on, bloqueado, abierto, onToggle, onDetalle, categoria }) {
  const hayDetalle = !!(t.medicion || t.nota);
  return (
    <div
      className={`flex items-stretch overflow-hidden rounded-full border transition ${
        on ? "border-accent bg-accent" : "border-slate-200 bg-white hover:border-accent/40"
      } ${bloqueado ? "opacity-40" : ""}`}
    >
      <button
        type="button"
        onClick={onToggle}
        title={categoria ? tx(`${categoria} · seleccionar`, `${categoria} · select`) : undefined}
        className={`flex items-center gap-1.5 py-1 pl-2.5 text-xs font-semibold transition ${
          hayDetalle ? "pr-2" : "pr-2.5"
        } ${on ? "text-white" : "text-slate-700 hover:bg-accent/5"}`}
      >
        {on ? <Check size={11} /> : <Punto m={t.medicion} />}
        {t.tag}
      </button>
      {hayDetalle && (
        <button
          type="button"
          onClick={onDetalle}
          title={tx("Ver la medición y los ejemplos", "See the measurement and examples")}
          className={`flex items-center border-l px-1.5 transition ${
            on ? "border-white/30 text-white/80 hover:bg-white/10" : "border-slate-200 text-slate-400 hover:bg-slate-50"
          }`}
        >
          <ChevronDown size={11} className={`transition ${abierto ? "" : "-rotate-90"}`} />
        </button>
      )}
    </div>
  );
}

export default function HashtagCatalog({ terms, onToggleTerm, maxTerms, onUsageChange }) {
  const [data, setData] = useState(null);
  const [abierta, setAbierta] = useState(null); // categoría desplegada
  const [detalle, setDetalle] = useState(null); // hashtag con medición a la vista
  const [ayuda, setAyuda] = useState(false);
  const [midiendo, setMidiendo] = useState(null); // id de categoría en medición
  const [error, setError] = useState(null);

  useEffect(() => {
    getCatalog().then(setData).catch((e) => setError(e.message));
  }, []);

  const medir = async (categoria) => {
    setMidiendo(categoria || "todo");
    setError(null);
    try {
      const r = await measureCatalog({ categoria, soloSinMedir: false });
      setData(r.catalogo);
      onUsageChange?.(r.usage);
    } catch (e) {
      setError(e.message);
    } finally {
      setMidiendo(null);
    }
  };

  const activo = (t) => terms.some((x) => x.toLowerCase() === t.toLowerCase());
  const lleno = terms.length >= maxTerms;
  const verDetalle = (tag) => setDetalle((d) => (d === tag ? null : tag));

  if (error) {
    return <div className="rounded-xl border border-quemada/40 bg-quemada/10 p-3 text-xs text-slate-700">{error}</div>;
  }
  if (!data) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500">
        <Loader2 size={13} className="animate-spin" /> {tx("Cargando catálogo…", "Loading catalog…")}
      </div>
    );
  }

  // Los mejores medidos de todo el catálogo: es la respuesta corta a
  // "¿qué hashtag sirve?" sin tener que abrir categoría por categoría.
  const top = data.categorias
    .flatMap((c) => c.tags.map((t) => ({ ...t, categoria: c.categoria })))
    .filter((t) => t.medicion)
    .sort((a, b) => b.medicion.pctUtil - a.medicion.pctUtil)
    .slice(0, 5);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <Hash size={13} className="text-slate-400" /> {tx("Hashtags por categoría", "Hashtags by category")}
        </span>
        <span className="text-[10px] text-slate-400">
          {tx(`${data.medidos}/${data.total} medidos`, `${data.medidos}/${data.total} measured`)}
        </span>
        <button
          type="button"
          onClick={() => setAyuda((a) => !a)}
          title={tx("Qué significa todo esto", "What all this means")}
          className={`rounded-lg p-1 transition hover:bg-slate-100 ${ayuda ? "text-accent" : "text-slate-300"}`}
        >
          <HelpCircle size={13} />
        </button>
        {data.medidos < data.total && (
          <button
            type="button"
            onClick={() => medir(null)}
            disabled={!!midiendo}
            className="ml-auto flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
          >
            {midiendo ? <Loader2 size={10} className="animate-spin" /> : <Activity size={10} />}
            {tx("Medir lo que falta", "Measure the rest")}
          </button>
        )}
      </div>

      {ayuda && (
        <p className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] leading-snug text-slate-500">
          {tx(
            <>
              Un hashtag de <b>tema</b> (#ai) trae cualquier formato: gatos, comida, efectos. Uno de <b>formato</b>{" "}
              (#explained) trae gente explicando algo — que ya es tu formato. El <b>% útil</b> es medido: adaptables sobre
              videos traídos. El puntito de cada chip es ese porcentaje:{" "}
            </>,
            <>
              A <b>topic</b> hashtag (#ai) brings any format: cats, food, effects. A <b>format</b> one{" "}
              (#explained) brings people explaining something — which is already your format. The <b>% useful</b> is measured:
              adaptable videos over fetched videos. Each chip's dot is that percentage:{" "}
            </>
          )}
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-sana align-middle" /> {tx("sirve", "works")} ·{" "}
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-alerta align-middle" /> {tx("regular", "so-so")} ·{" "}
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-quemada align-middle" /> {tx("no sirve", "doesn't work")} ·{" "}
          <span className="inline-block h-1.5 w-1.5 rounded-full border border-slate-300 align-middle" /> {tx("sin medir.", "not measured.")}
        </p>
      )}

      {/* Respuesta corta: los que mejor midieron, de todo el catálogo */}
      {top.length > 0 && (
        <div className="mt-2 rounded-lg border border-sana/30 bg-sana/5 p-2">
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">{tx("Los que mejor miden", "Best measured")}</div>
          <div className="flex flex-wrap gap-1.5">
            {top.map((t) => (
              <TagChip
                key={`top-${t.tag}`}
                t={t}
                categoria={t.categoria}
                on={activo(t.tag)}
                bloqueado={!activo(t.tag) && lleno}
                abierto={detalle === `top-${t.tag}`}
                onToggle={() => (!activo(t.tag) && lleno ? null : onToggleTerm(t.tag))}
                onDetalle={() => verDetalle(`top-${t.tag}`)}
              />
            ))}
          </div>
          {top.map((t) => detalle === `top-${t.tag}` && <Detalle key={`d-${t.tag}`} t={t} />)}
        </div>
      )}

      <div className="mt-2 space-y-1.5">
        {data.categorias.map((cat) => {
          const open = abierta === cat.id;
          const usados = cat.tags.filter((t) => activo(t.tag)).length;
          const sinMedir = cat.tags.filter((t) => !t.medicion).length;
          return (
            <div key={cat.id} className={`rounded-lg border ${cat.destacada ? "border-accent/30 bg-accent/5" : "border-slate-100"}`}>
              <button
                type="button"
                onClick={() => {
                  setAbierta(open ? null : cat.id);
                  setDetalle(null);
                }}
                className="flex w-full items-center gap-2 px-2.5 py-2 text-left"
              >
                <ChevronDown size={13} className={`shrink-0 text-slate-400 transition ${open ? "" : "-rotate-90"}`} />
                <span className="text-xs font-bold text-slate-700">{cat.categoria}</span>
                {cat.destacada && (
                  <span className="flex items-center gap-1 rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-bold text-accent">
                    <Lightbulb size={9} /> {tx("EMPEZÁ ACÁ", "START HERE")}
                  </span>
                )}
                {usados > 0 && <span className="rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-bold text-white">{usados}</span>}
                <span className="ml-auto text-[10px] text-slate-400">{cat.tags.length}</span>
              </button>

              {open && (
                <div className="space-y-2 px-2.5 pb-2.5">
                  {cat.nota && <p className="text-[11px] leading-snug text-slate-500">{cat.nota}</p>}

                  <div className="flex flex-wrap gap-1.5">
                    {cat.tags.map((t) => (
                      <TagChip
                        key={t.tag}
                        t={t}
                        on={activo(t.tag)}
                        bloqueado={!activo(t.tag) && lleno}
                        abierto={detalle === t.tag}
                        onToggle={() => (!activo(t.tag) && lleno ? null : onToggleTerm(t.tag))}
                        onDetalle={() => verDetalle(t.tag)}
                      />
                    ))}
                  </div>

                  {cat.tags.map((t) => detalle === t.tag && <Detalle key={`d-${t.tag}`} t={t} />)}

                  {sinMedir > 0 && (
                    <button
                      type="button"
                      onClick={() => medir(cat.id)}
                      disabled={!!midiendo}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      {midiendo === cat.id ? <Loader2 size={10} className="animate-spin" /> : <Activity size={10} />}
                      {tx("Medir esta categoría", "Measure this category")} ({cat.tags.length} hashtags · ~USD{" "}
                      {((cat.tags.length * data.porHashtag) / 1000 * 1.5).toFixed(2)})
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
