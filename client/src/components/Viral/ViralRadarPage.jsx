// ============================================================
//  VIRAL RADAR — pantalla del módulo.
//  Tres vistas: Radar (grilla de videos), Tendencias (clústeres) e
//  Ideas (biblioteca de guiones generados).
// ============================================================
import { useEffect, useState } from "react";
import { Radar, Flame, Lightbulb, AlertTriangle, Loader2, Filter, DatabaseZap, ArrowDownWideNarrow, Sparkles } from "lucide-react";
import SearchBar from "./SearchBar.jsx";
import VideoCard from "./VideoCard.jsx";
import VideoDetail from "./VideoDetail.jsx";
import TrendsDashboard from "./TrendsDashboard.jsx";
import IdeasLibrary from "./IdeasLibrary.jsx";
import SavedSearches from "./SavedSearches.jsx";
import {
  getViralConfig, runSearch, adaptVideo, updateIdea, clearSeen, fmtViews,
  getSearches, openSearch, deleteSearch, clearSearches, importStyleFromPosts,
} from "../../lib/viralApi.js";
import { tx } from "../../lib/i18n.js";

// TikTok solo, y ventana de 90 días: los dos defaults salen de medir los
// actores reales — ver el comentario en server/src/lib/viral/index.js.
const DEFAULT_PARAMS = {
  terms: [],
  platforms: ["tiktok"],
  langs: ["en", "es", "pt"], // inglés primero: midió muy por encima del resto
  days: 90,
  searchMode: "hashtag", // el método manual del usuario
  minViews: 500000, // se traen desde 500k; los <1M salen marcados
};

// Criterios de orden de la grilla. El default ("relevancia") es el que ya
// venía del backend: compatibilidad × viralidad. Los demás existen porque
// cada uno responde otra pregunta — "qué explotó más" no es lo mismo que
// "quién lo logró con menos audiencia", y esa segunda suele ser la
// interesante para copiar el formato.
const ORDENES = [
  // label/tip son getters: se traducen al leerlos, no al importar el módulo.
  {
    id: "relevancia",
    get label() { return tx("Relevancia", "Relevance"); },
    get tip() { return tx("Compatibilidad con tu estilo × viralidad. Es el orden con el que llegan.", "Fit with your style × virality. It's the order they arrive in."); },
  },
  {
    id: "fit",
    label: "Fit",
    get tip() { return tx("Qué tan adaptable es a tu formato, de mayor a menor.", "How adaptable it is to your format, highest first."); },
    get: (i) => i.fitScore ?? -1,
  },
  {
    id: "views",
    get label() { return tx("Vistas", "Views"); },
    get tip() { return tx("Reproducciones totales.", "Total plays."); },
    get: (i) => i.views ?? 0,
  },
  {
    id: "ratio",
    get label() { return tx("Amplificación", "Amplification"); },
    get tip() { return tx("Cuántas veces superó a su propia audiencia. Lo que explotó lejos de su tamaño.", "How many times it beat its own audience. What blew up far beyond its size."); },
    get: (i) => i.ratio ?? -1,
  },
  {
    id: "velocity",
    get label() { return tx("Velocidad", "Velocity"); },
    get tip() { return tx("Reproducciones por día desde que se publicó: lo que está corriendo ahora.", "Plays per day since it was posted: what's taking off right now."); },
    get: (i) => i.velocity ?? -1,
  },
  {
    id: "followers",
    get label() { return tx("Seguidores", "Followers"); },
    get tip() { return tx("Tamaño de la cuenta que lo publicó, de mayor a menor.", "Size of the account that posted it, largest first."); },
    get: (i) => i.authorFollowers ?? -1,
  },
  {
    id: "reciente",
    get label() { return tx("Más reciente", "Most recent"); },
    get tip() { return tx("Fecha de publicación del video.", "The video's publish date."); },
    get: (i) => (i.publishedAt ? Date.parse(i.publishedAt) : 0),
  },
];

function DemoNotice() {
  return (
    <div className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5 text-sm text-slate-700">
      {tx(
        <>Viral Radar consulta un proveedor de datos pago sobre tu cuenta real — <b>no está disponible en modo demo</b>.</>,
        <>Viral Radar queries a paid data provider about your real account — <b>it's not available in demo mode</b>.</>
      )}
    </div>
  );
}

// El embudo resumido: solo mostrar ícono con tooltip
function Funnel({ funnel, cost, cached, mode }) {
  const d = funnel.descartes || {};
  const info = [
    tx(`Traídos: ${funnel.traidos}`, `Fetched: ${funnel.traidos}`),
    funnel.bajoUmbral > 0 ? tx(`${funnel.bajoUmbral} bajo 1M`, `${funnel.bajoUmbral} under 1M`) : null,
    tx(`Bajo ${((funnel.piso || 500000) / 1000).toFixed(0)}k: -${d.pocasVistas}`, `Under ${((funnel.piso || 500000) / 1000).toFixed(0)}k: -${d.pocasVistas}`),
    tx(`Finales: ${funnel.finales}`, `Final: ${funnel.finales}`),
  ].filter(Boolean).join(" · ");

  return (
    <div className="flex items-center gap-2">
      <button
        title={info}
        className="flex items-center gap-1.5 rounded-full bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
      >
        <Filter size={13} />
      </button>
      <span className="text-xs text-slate-500">{tx(`${funnel.finales} resultados`, `${funnel.finales} results`)}</span>
    </div>
  );
}

export default function ViralRadarPage({ isDemo, timing }) {
  const [config, setConfig] = useState(null);
  const [view, setView] = useState("radar"); // radar | tendencias | ideas
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [detail, setDetail] = useState(null); // video abierto en el panel
  const [adaptations, setAdaptations] = useState({}); // videoId -> resultado del pipeline
  const [adaptingId, setAdaptingId] = useState(null);
  const [ideasToken, setIdeasToken] = useState(0); // fuerza recarga de la biblioteca
  const [minFit, setMinFit] = useState(0);
  const [termFilter, setTermFilter] = useState(null); // null = todos los términos
  const [soloNuevos, setSoloNuevos] = useState(false); // oculta los ya vistos
  const [orden, setOrden] = useState("relevancia"); // ver ORDENES
  const [limpiando, setLimpiando] = useState(false);
  const [searches, setSearches] = useState([]); // historial persistido
  const [searchId, setSearchId] = useState(null); // cuál se está viendo
  const [abriendo, setAbriendo] = useState(null); // id en carga desde caché
  const [importando, setImportando] = useState(false);
  const [importMsg, setImportMsg] = useState(null);

  useEffect(() => {
    if (isDemo) return;
    getViralConfig().then(setConfig).catch((e) => setError(e.message));
    // El historial se carga solo, y la última búsqueda se reabre desde la
    // caché: refrescar la página deja de borrar lo que estabas mirando.
    getSearches()
      .then((r) => {
        setSearches(r.searches || []);
        const ultima = r.searches?.[0];
        if (!ultima) return;
        return openSearch(ultima.id)
          .then((res) => {
            setResult(res);
            setSearchId(ultima.id);
            setParams((p) => ({ ...p, ...ultima.params }));
          })
          .catch(() => {
            /* la caché de esa búsqueda venció: se deja el historial y ya */
          });
      })
      .catch(() => {
        /* sin historial no pasa nada: la pantalla arranca vacía */
      });
  }, [isDemo]);

  if (isDemo) return <DemoNotice />;

  // `mode` define el presupuesto de resultados ("normal" 100 / "economico" 20).
  // `refresh` es lo ÚNICO que vuelve a consultarle al proveedor: la caché de
  // una búsqueda ya hecha no vence sola. El modo efectivo se lee de
  // `result.params.mode` (lo devuelve el backend), sin estado extra acá.
  const doSearch = async (mode = "normal", refresh = false) => {
    const budget = config?.usage?.modes?.[mode];
    setLoading(true);
    setError(null);
    try {
      const r = await runSearch({ ...params, mode, budget }, { refresh });
      setResult(r);
      setSearchId(r.searchId || null);
      if (r.searches) setSearches(r.searches);
      setTermFilter(null); // resultados nuevos: se muestra todo
      setConfig((c) => (c ? { ...c, usage: r.usage || c.usage } : c));
      setView("radar");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const doAdapt = async (item) => {
    setAdaptingId(item.id);
    setError(null);
    try {
      const r = await adaptVideo({ params: result?.params || params, videoId: item.id, item });
      setAdaptations((prev) => ({ ...prev, [item.id]: r }));
      setConfig((c) => (c ? { ...c, usage: r.usage || c.usage } : c));
      setIdeasToken((t) => t + 1);
      setDetail(item); // abre el panel con el guion recién generado
    } catch (e) {
      setError(e.message);
    } finally {
      setAdaptingId(null);
    }
  };

  const criterio = ORDENES.find((o) => o.id === orden);
  const items = (result?.items || []).filter(
    (i) =>
      (i.fitScore ?? 0) >= minFit &&
      (!termFilter || i.sourceTerm === termFilter) &&
      (!soloNuevos || !i.yaVisto)
  );
  // Siempre descendente: en todos estos criterios "más" es "mejor". Sin
  // `get` (relevancia) se respeta el orden en que vino del backend.
  if (criterio?.get) items.sort((a, b) => criterio.get(b) - criterio.get(a));

  // Carga el archivo de estilo con las transcripciones de tus propios
  // reels: es lo que hace que los guiones dejen de sonar genéricos.
  const importarGuiones = async () => {
    setImportando(true);
    setImportMsg(null);
    setError(null);
    try {
      const r = await importStyleFromPosts({ max: 30 });
      setConfig((c) => (c ? { ...c, estilo: r.estilo } : c));
      setImportMsg(
        tx(
          `Listo: ${r.escritos} guiones tuyos cargados (de ${r.disponibles} publicaciones transcritas), ordenados por engagement.`,
          `Done: ${r.escritos} of your scripts loaded (from ${r.disponibles} transcribed posts), sorted by engagement.`
        )
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setImportando(false);
    }
  };

  // Reabrir una búsqueda guardada: SOLO caché, no le pide nada al
  // proveedor. Si la caché venció el backend responde 409 y se dice.
  const abrirGuardada = async (s) => {
    setAbriendo(s.id);
    setError(null);
    try {
      const r = await openSearch(s.id);
      setResult(r);
      setSearchId(s.id);
      setParams((p) => ({ ...p, ...s.params }));
      setTermFilter(null);
      setView("radar");
    } catch (e) {
      setError(e.message);
    } finally {
      setAbriendo(null);
    }
  };

  const borrarGuardada = async (s) => {
    try {
      const r = await deleteSearch(s.id);
      setSearches(r.searches || []);
      if (searchId === s.id) setSearchId(null);
    } catch (e) {
      setError(e.message);
    }
  };

  const borrarTodas = async () => {
    try {
      const r = await clearSearches();
      setSearches(r.searches || []);
      setSearchId(null);
    } catch (e) {
      setError(e.message);
    }
  };

  // Olvidar el historial: todo vuelve a contar como nuevo.
  const olvidarVistos = async () => {
    setLimpiando(true);
    try {
      await clearSeen();
      setSoloNuevos(false);
      // Se relee la búsqueda desde caché para refrescar las marcas (gratis).
      await doSearch(result?.params?.mode || "normal", false);
    } catch (e) {
      setError(e.message);
    } finally {
      setLimpiando(false);
    }
  };
  const searchedTerms = result?.params?.terms || [];
  const blocked = config && !config.providerReady;

  const TABS = [
    { id: "radar", label: "Radar", icon: Radar, badge: result?.items?.length },
    { id: "tendencias", label: tx("Tendencias", "Trends"), icon: Flame, badge: result?.trends?.clusters?.length },
    { id: "ideas", label: tx("Ideas", "Ideas"), icon: Lightbulb, badge: config?.ideaCounts?.total },
  ];

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Radar size={24} className="text-accent" /> Viral Radar
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {tx(
              "Busca contenido viral en 6 idiomas, filtra lo que de verdad se desbordó y lo traduce a tu formato.",
              "Finds viral content in 6 languages, filters what truly blew up and translates it to your format."
            )}
          </p>
        </div>
        <nav className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setView(t.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  view === t.id ? "bg-white text-accent shadow-sm" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Icon size={15} /> {t.label}
                {t.badge > 0 && <span className="rounded-full bg-slate-200 px-1.5 text-[10px] font-bold">{t.badge}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Configuración incompleta: se dice qué falta, no se falla en silencio */}
      {blocked && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-quemada/40 bg-quemada/10 p-4 text-sm text-slate-700">
          <AlertTriangle size={17} className="mt-0.5 shrink-0 text-quemada" />
          <div>
            {tx(
              <>
                <b>El proveedor de datos no está activo.</b> Viral Radar necesita <code>APIFY_TOKEN</code> y{" "}
                <code>EXTERNAL_POST_PROVIDER=apify</code> en <code>server/.env</code>. Hoy el proveedor activo es “
                {config.provider}”.
              </>,
              <>
                <b>The data provider isn't active.</b> Viral Radar needs <code>APIFY_TOKEN</code> and{" "}
                <code>EXTERNAL_POST_PROVIDER=apify</code> in <code>server/.env</code>. The active provider today is “
                {config.provider}”.
              </>
            )}
          </div>
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-quemada/40 bg-quemada/10 p-4 text-sm text-slate-700">{error}</div>
      )}

      {view !== "ideas" && (
        <SearchBar
          params={params}
          onChange={setParams}
          onSearch={(mode) => doSearch(mode, false)}
          onRefresh={() => doSearch(result?.params?.mode || "normal", true)}
          loading={loading}
          usage={config?.usage}
          saldo={config?.saldo}
          maxTerms={config?.maxTerms || 5}
          onImportScripts={importarGuiones}
          importingScripts={importando}
          hasScripts={config?.estilo?.hasExamples}
          scriptCount={config?.estilo?.scriptCount}
        />
      )}

      {view !== "ideas" && (
        <SavedSearches
          searches={searches}
          activeId={searchId}
          busyId={abriendo}
          onOpen={abrirGuardada}
          onDelete={borrarGuardada}
          onClearAll={borrarTodas}
        />
      )}


      {/* --- RADAR --- */}
      {view === "radar" && (
        <>
          {loading && (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <Loader2 size={24} className="animate-spin text-accent" />
              <p className="text-sm font-semibold text-slate-700">
                {tx(
                  `Buscando ${params.terms.length === 1 ? `“${params.terms[0]}”` : `${params.terms.length} temas`} en ${params.langs.length} idiomas…`,
                  `Searching ${params.terms.length === 1 ? `“${params.terms[0]}”` : `${params.terms.length} topics`} in ${params.langs.length} languages…`
                )}
              </p>
              <p className="text-xs text-slate-500">
                {tx(
                  "El proveedor tarda entre 30 y 90 segundos. Después queda en caché y repetir esta búsqueda sale gratis: solo vuelve a cobrar si apretás “Actualizar caché”.",
                  "The provider takes 30 to 90 seconds. After that it's cached and repeating this search is free: it only charges again if you hit “Refresh cache”."
                )}
              </p>
            </div>
          )}

          {!loading && result && (
            <>
              <Funnel
                funnel={result.funnel}
                cost={result.cost}
                cached={result.cached}
                mode={result.params?.mode}
              />

              {/* Filtro por término: con varios temas buscados, deja ver
                  cuál aportó qué — y cuál no aportó nada. */}
              {searchedTerms.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-400">{tx("Término", "Term")}</span>
                  <button
                    onClick={() => setTermFilter(null)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      !termFilter ? "bg-accent text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {tx("Todos", "All")} <span className="opacity-70">{result.items.length}</span>
                  </button>
                  {searchedTerms.map((t) => {
                    const n = result.funnel?.finalesPorTermino?.[t] || 0;
                    return (
                      <button
                        key={t}
                        onClick={() => setTermFilter(termFilter === t ? null : t)}
                        disabled={n === 0}
                        title={n === 0 ? tx(`“${t}” no dejó ningún video tras los filtros`, `“${t}” left no videos after the filters`) : undefined}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                          termFilter === t ? "bg-accent text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {t} <span className="opacity-70">{n}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-slate-500">
                  <b className="text-slate-900">{items.length}</b> {tx("videos ordenados por", "videos sorted by")}{" "}
                  <span title={criterio?.tip}>{(criterio?.label || tx("relevancia", "relevance")).toLowerCase()}</span>
                </span>
                {/* Ya vistos: el radar recuerda lo que te mostró antes */}
                {result.seen && (result.seen.yaVistos > 0 || result.seen.adaptados > 0) && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      onClick={() => setSoloNuevos((s) => !s)}
                      className={`rounded-full px-3 py-1.5 font-semibold transition ${
                        soloNuevos ? "bg-accent text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {tx("Solo nuevos", "New only")} <span className="opacity-70">{result.seen.nuevos}</span>
                    </button>
                    <span className="text-slate-400">
                      {tx(`${result.seen.yaVistos} ya vistos`, `${result.seen.yaVistos} already seen`)}
                      {result.seen.adaptados > 0 &&
                        tx(` · ${result.seen.adaptados} ya adaptados`, ` · ${result.seen.adaptados} already adapted`)}
                    </span>
                    <button
                      onClick={olvidarVistos}
                      disabled={limpiando}
                      title={tx("Borra el historial: todos vuelven a contar como nuevos", "Clears the history: everything counts as new again")}
                      className="rounded-lg px-2 py-1 font-semibold text-slate-400 underline transition hover:text-slate-600 disabled:opacity-40"
                    >
                      {limpiando ? "…" : tx("olvidar", "forget")}
                    </button>
                  </div>
                )}

                <div className="ml-auto flex items-center gap-2 text-xs text-slate-500">
                  {tx("Fit mínimo", "Min. fit")}
                  {[0, 46, 71].map((n) => (
                    <button
                      key={n}
                      onClick={() => setMinFit(n)}
                      className={`rounded-full px-2.5 py-1 font-semibold transition ${
                        minFit === n ? "bg-accent text-white" : "bg-slate-100 hover:bg-slate-200"
                      }`}
                    >
                      {n === 0 ? tx("Todos", "All") : `${n}+`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ordenar: cada criterio responde otra pregunta sobre la misma
                  tanda de videos, y ninguno cuesta plata (es orden local). */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-400">
                  <ArrowDownWideNarrow size={13} /> {tx("Ordenar por", "Sort by")}
                </span>
                {ORDENES.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setOrden(o.id)}
                    title={o.tip}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                      orden === o.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>

              {items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                  {tx(
                    "Ningún video pasó los filtros. Probá con un rango de fechas más amplio, más profundidad, o bajá el filtro de fit mínimo.",
                    "No videos passed the filters. Try a wider date range, more depth, or lower the minimum fit filter."
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                  {items.map((item) => (
                    <VideoCard
                      key={item.id}
                      item={item}
                      adapting={adaptingId === item.id}
                      onOpen={() => setDetail(item)}
                      onAdapt={() => doAdapt(item)}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {!loading && !result && !blocked && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Radar size={32} className="mx-auto text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                {tx(
                  "Elegí uno de los términos recomendados —o escribí los tuyos— y apretá Buscar.",
                  "Pick one of the recommended terms —or type your own— and hit Search."
                )}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                {tx(
                  `Traduzco el término a ${params.langs.length} idiomas, consulto Instagram Reels y TikTok, descarto todo lo que no pase ${fmtViews(params.minViews || 500000)} de reproducciones (los que no llegan al millón salen marcados), saco los reposteos del mismo audio y te muestro solo lo que podrías adaptar a tu formato.`,
                  `I translate the term into ${params.langs.length} languages, query Instagram Reels and TikTok, drop everything under ${fmtViews(params.minViews || 500000)} plays (those under a million are flagged), remove reposts of the same audio and show you only what you could adapt to your format.`
                )}
              </p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-400">
                {tx(
                  <>
                    Si es la primera vez, usá <b className="text-emerald-700">Prueba</b>: trae{" "}
                    {config?.usage?.modes?.economico ?? 20} resultados para verificar que el circuito funciona. Con una
                    muestra tan chica es normal que ninguno supere el millón de vistas.
                  </>,
                  <>
                    If it's your first time, use <b className="text-emerald-700">Test</b>: it fetches{" "}
                    {config?.usage?.modes?.economico ?? 20} results to check that everything works. With such a small
                    sample it's normal for none to pass a million views.
                  </>
                )}
              </p>
            </div>
          )}
        </>
      )}

      {/* --- TENDENCIAS --- */}
      {view === "tendencias" && (
        <TrendsDashboard
          trends={result?.trends}
          items={result?.items}
          onOpenVideo={(v) => {
            setView("radar");
            setDetail(v);
          }}
        />
      )}

      {/* --- IDEAS --- */}
      {view === "ideas" && (
        <IdeasLibrary
          timing={timing}
          refreshToken={ideasToken}
          onCountsChange={(counts) => setConfig((c) => (c ? { ...c, ideaCounts: counts } : c))}
        />
      )}

      {/* Panel de detalle */}
      {detail && (
        <VideoDetail
          item={detail}
          timing={timing}
          result={adaptations[detail.id]}
          adapting={adaptingId === detail.id}
          onAdapt={() => doAdapt(detail)}
          onClose={() => setDetail(null)}
          onIdeaUpdated={async (patch, yaActualizada) => {
            const nueva = yaActualizada || (await updateIdea(adaptations[detail.id].idea.id, patch)).idea;
            setAdaptations((prev) => ({ ...prev, [detail.id]: { ...prev[detail.id], idea: nueva } }));
            setIdeasToken((t) => t + 1);
            return nueva;
          }}
          onSentToPlanner={(r) => {
            setConfig((c) => (c ? { ...c, ideaCounts: r.counts } : c));
            setAdaptations((prev) => ({ ...prev, [detail.id]: { ...prev[detail.id], idea: r.idea } }));
            setIdeasToken((t) => t + 1);
          }}
        />
      )}
    </div>
  );
}
