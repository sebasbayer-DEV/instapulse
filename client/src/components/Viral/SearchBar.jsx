// Barra de busqueda del radar: terminos + filtros + costo estimado.
//
// Se puede buscar UNO o VARIOS temas a la vez (hasta `maxTerms`). El
// presupuesto es el mismo: buscar tres temas no cuesta el triple, cada uno
// se lleva un tercio de la muestra. Eso se muestra al lado de cada chip.
//
// Dos botones, dos presupuestos: "Buscar" trae 100 resultados y "Prueba"
// trae 20. El costo de cada uno se pide al backend cada vez que cambian los
// filtros (es un calculo, no una llamada al proveedor) para que nunca se
// dispare una busqueda sin saber cuanto cuesta.
import { useEffect, useState } from "react";
import {
  SlidersHorizontal,
  RefreshCw,
  Loader2,
  DollarSign,
  FlaskConical,
  Search,
  Wallet,
  Sparkles,
  ChevronDown,
  Plus,
} from "lucide-react";
import { quoteSearch, LANG_FLAG, LANG_NAME, LANG_WARN } from "../../lib/viralApi.js";
import TermsInput from "./TermsInput.jsx";
import Suggestions from "./Suggestions.jsx";
import HashtagCatalog from "./HashtagCatalog.jsx";
import AddTermsModal from "./AddTermsModal.jsx";

// Orden por rendimiento medido: inglés muy por encima del resto, después
// los mercados donde TikTok es enorme. Hindi va último y avisado.
const LANGS = ["en", "es", "pt", "id", "th", "vi", "fil", "it", "fr", "hi"];
// TikTok ordena por relevancia, no por fecha: una ventana angosta descarta
// casi todo lo que llega. Por eso el default es 90 días y existe "cualquiera".
const RANGOS = [
  { days: 30, label: "30 días" },
  { days: 90, label: "90 días" },
  { days: 365, label: "1 año" },
  { days: 0, label: "Cualquiera" },
];

function Toggle({ active, onClick, children, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
        active ? "bg-accent text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      {children}
    </button>
  );
}

export default function SearchBar({ params, onChange, onSearch, onRefresh, loading, usage, saldo, maxTerms = 5 }) {
  const [showFilters, setShowFilters] = useState(false);
  const [showAddTermsModal, setShowAddTermsModal] = useState(false);
  const [showIdeas, setShowIdeas] = useState(false);
  const [quotes, setQuotes] = useState({});
  const [quoting, setQuoting] = useState(false);

  const modes = usage?.modes || { normal: 100, economico: 20 };
  const terms = params.terms || [];

  // Agrega o quita un término desde los chips de recomendaciones.
  const toggleTerm = (t) => {
    const existe = terms.some((x) => x.toLowerCase() === t.toLowerCase());
    if (existe) onChange({ ...params, terms: terms.filter((x) => x.toLowerCase() !== t.toLowerCase()) });
    else if (terms.length < maxTerms) onChange({ ...params, terms: [...terms, t] });
  };

  // Cuántos resultados le tocan a cada término (el presupuesto se reparte).
  const porTermino = (modo) => {
    const total = quotes[modo]?.resultados;
    if (!total || !terms.length) return null;
    return `· ${Math.floor(total / terms.length)}`;
  };

  // Re-cotiza los DOS modos cuando cambian los filtros que afectan el costo.
  useEffect(() => {
    let alive = true;
    setQuoting(true);
    Promise.all([
      quoteSearch({ ...params, mode: "normal", budget: modes.normal }),
      quoteSearch({ ...params, mode: "economico", budget: modes.economico }),
    ])
      .then(([n, e]) => alive && setQuotes({ normal: n, economico: e }))
      .catch(() => alive && setQuotes({}))
      .finally(() => alive && setQuoting(false));
    return () => {
      alive = false;
    };
  }, [params.platforms.join(","), params.langs.join(","), params.minViews, modes.normal, modes.economico]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleIn = (key, value) => {
    const list = params[key];
    const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
    if (!next.length) return; // nunca dejar la lista vacía
    onChange({ ...params, [key]: next });
  };

  // Un modo se puede correr si quedan búsquedas Y resultados suficientes hoy.
  // `resultsLeft` / `searchesLeft` vienen en null cuando no hay tope
  // configurado (el default). Sólo frenan si el backend define un límite.
  const puedeCorrer = (modo) => {
    if (!terms.length || loading) return false;
    // Sin crédito suficiente en el proveedor no se lanza: una búsqueda a
    // medias se paga igual y no sirve.
    const costo = quotes[modo]?.usd;
    if (saldo && costo != null && saldo.disponibleUsd < costo * 1.3) return false;
    if (!usage) return true;
    if (usage.searchesLeft === 0) return false;
    const pedidos = quotes[modo]?.resultados;
    if (usage.resultsLeft == null || pedidos == null) return true;
    return pedidos <= usage.resultsLeft;
  };

  const sinCredito = saldo && quotes.economico && saldo.disponibleUsd < quotes.economico.usd * 1.3;

  const submit = (e) => {
    e.preventDefault();
    if (puedeCorrer("normal")) onSearch("normal");
  };

  const costo = (modo) => (quotes[modo] ? `USD ${quotes[modo].usd.toFixed(2)}` : "…");

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Crédito disponible: DATO PRINCIPAL */}
      {saldo && (
        <div className="grid grid-cols-3 gap-3">
          <div className={`rounded-lg border px-4 py-4 ${sinCredito ? "border-quemada/40 bg-quemada/10" : "border-slate-200 bg-gradient-to-br from-sana/10 to-slate-50"}`}>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Crédito disponible</div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">USD {saldo.disponibleUsd.toFixed(2)}</div>
            {!sinCredito && (
              <>
                <div className="mt-2 h-1.5 rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-sana"
                    style={{
                      width: `${Math.min((saldo.disponibleUsd / saldo.topeUsd) * 100, 100)}%`,
                    }}
                  />
                </div>
                <div className="mt-1 text-xs text-slate-500">de USD {saldo.topeUsd.toFixed(0)}</div>
              </>
            )}
            {sinCredito && (
              <a
                href="https://console.apify.com/settings/billing"
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block rounded-lg bg-quemada px-2.5 py-1 text-xs font-bold text-white hover:bg-quemada/80"
              >
                Recargar
              </a>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Costo por búsqueda</div>
            <div className="mt-2 text-2xl font-extrabold text-slate-900">{costo("normal").split(" ")[1]}</div>
            <div className="mt-1 text-xs text-slate-500">modo normal ({modes.normal} resultados)</div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Uso de hoy</div>
            {usage ? (
              <>
                <div className="mt-2 text-2xl font-extrabold text-slate-900">{usage.searches} búsquedas</div>
                <div className="mt-1 text-xs text-slate-500">USD {usage.usd.toFixed(2)} gastados</div>
              </>
            ) : (
              <div className="mt-2 text-xs text-slate-500">Sin límite</div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row">
        <TermsInput
          terms={terms}
          onChange={(next) => onChange({ ...params, terms: next })}
          maxTerms={maxTerms}
          perTerm={terms.length > 1 ? porTermino("normal") : null}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
              showFilters ? "border-accent bg-accent/5 text-accent" : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal size={15} /> Filtros
          </button>

          {/* Versión económica: la de probar. */}
          <button
            type="button"
            onClick={() => onSearch("economico")}
            disabled={!puedeCorrer("economico")}
            title={`Trae solo ${modes.economico} resultados. Para verificar que todo funciona sin gastar.`}
            className="flex items-center gap-1.5 rounded-xl border border-sana/50 bg-sana/10 px-3 py-2 text-sm font-bold text-emerald-700 transition hover:bg-sana/20 disabled:opacity-40"
          >
            <FlaskConical size={15} />
            Prueba ({modes.economico})
            <span className="font-normal opacity-70">{costo("economico")}</span>
          </button>

          <button
            type="submit"
            disabled={!puedeCorrer("normal")}
            title={`Trae ${modes.normal} resultados.`}
            className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white transition hover:bg-accent-dark disabled:opacity-50"
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
            {loading ? "Buscando…" : `Buscar (${modes.normal})`}
            {!loading && <span className="font-normal opacity-70">{costo("normal")}</span>}
          </button>
        </div>
      </div>

      {/* Botón para abrir el modal de añadir términos */}
      {!showIdeas && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setShowAddTermsModal(true)}
            className="flex items-center gap-1.5 rounded-xl border border-accent/50 bg-accent/10 px-4 py-2.5 text-sm font-semibold text-accent transition hover:bg-accent/20"
          >
            <Plus size={16} /> Añadir términos
          </button>
          {terms.length > 0 && (
            <span className="flex items-center rounded-full bg-accent px-3 py-2.5 text-sm font-bold text-white">
              {terms.length} elegido{terms.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
      )}

      {/* Mantener la vista anterior como fallback (para compatibilidad) */}
      {showIdeas && (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <Suggestions terms={terms} onToggleTerm={toggleTerm} maxTerms={maxTerms} />
          <HashtagCatalog terms={terms} onToggleTerm={toggleTerm} maxTerms={maxTerms} />
        </div>
      )}

      {showFilters && (
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-xs font-bold uppercase tracking-wide text-slate-400">Plataforma</span>
            <Toggle active={params.platforms.includes("tiktok")} onClick={() => toggleIn("platforms", "tiktok")}>
              TikTok
            </Toggle>
            <Toggle
              active={params.platforms.includes("instagram")}
              onClick={() => toggleIn("platforms", "instagram")}
              title="Meta cerró la búsqueda de Reels por hashtag: el proveedor sólo devuelve fotos y carruseles recientes."
            >
              Instagram ⚠️
            </Toggle>
            {params.platforms.includes("instagram") && (
              <span className="text-[11px] leading-snug text-quemada">
                Instagram no puede descubrir Reels virales por hashtag (Meta cerró esa búsqueda): sólo devuelve fotos
                recientes. Vas a gastar presupuesto en resultados que se descartan.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-xs font-bold uppercase tracking-wide text-slate-400">Idiomas</span>
            {LANGS.map((l) => (
              <Toggle
                key={l}
                active={params.langs.includes(l)}
                onClick={() => toggleIn("langs", l)}
                title={LANG_WARN[l] || `Se consulta desde ${LANG_NAME[l]} (proxy del país)`}
              >
                {LANG_FLAG[l]} {LANG_NAME[l]}
                {LANG_WARN[l] && " ⚠️"}
              </Toggle>
            ))}
            {params.langs.some((l) => LANG_WARN[l]) && (
              <span className="text-[11px] leading-snug text-quemada">
                {params.langs.filter((l) => LANG_WARN[l]).map((l) => LANG_WARN[l]).join(" ")}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-xs font-bold uppercase tracking-wide text-slate-400">Buscar por</span>
            <Toggle
              active={(params.searchMode || "hashtag") === "hashtag"}
              onClick={() => onChange({ ...params, searchMode: "hashtag" })}
              title="Como lo hacés a mano: entra por el hashtag del tema."
            >
              Hashtag
            </Toggle>
            <Toggle
              active={params.searchMode === "frase"}
              onClick={() => onChange({ ...params, searchMode: "frase" })}
              title="Búsqueda por texto. Mediana de vistas más alta en la medición, pero más ruido de cuentas chicas."
            >
              Frase
            </Toggle>
            <span className="text-[11px] text-slate-400">
              Hashtag es tu método manual. Frase midió mejor mediana de vistas — probá los dos.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-xs font-bold uppercase tracking-wide text-slate-400">Publicados</span>
            {RANGOS.map((r) => (
              <Toggle key={r.days} active={params.days === r.days} onClick={() => onChange({ ...params, days: r.days })}>
                Últimos {r.label}
              </Toggle>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-xs font-bold uppercase tracking-wide text-slate-400">Piso de vistas</span>
            {[
              { v: 500000, label: "500k" },
              { v: 1000000, label: "1M" },
              { v: 250000, label: "250k" },
            ].map((o) => (
              <Toggle
                key={o.v}
                active={(params.minViews || 500000) === o.v}
                onClick={() => onChange({ ...params, minViews: o.v })}
              >
                {o.label}+
              </Toggle>
            ))}
            <span className="text-[11px] text-slate-400">
              Con piso de 500k entran también los que no llegan al millón — salen marcados con{" "}
              <b className="rounded bg-alerta px-1 text-slate-900">&lt;1M</b> para que no los confundas con virales.
            </span>
          </div>

          <p className="text-[11px] leading-snug text-slate-400">
            La cantidad de resultados la definen los botones: <b>Prueba</b> trae {modes.economico} y{" "}
            <b>Buscar</b> trae {modes.normal}, repartidos entre términos, plataformas e idiomas activos. Menos idiomas,
            menos términos o una sola red = muestra más profunda en cada uno.
          </p>
        </div>
      )}


      {/* Desglose del gasto + presupuesto del día */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-slate-700">
          <DollarSign size={13} className="text-sana" />
          {quoting
            ? "Estimando…"
            : quotes.normal
              ? `${quotes.normal.resultados} resultados = USD ${quotes.normal.usd.toFixed(2)} · prueba: ${quotes.economico?.resultados ?? "—"} = USD ${(quotes.economico?.usd ?? 0).toFixed(2)}`
              : "Costo no disponible"}
        </span>
        {quotes.normal?.calibrado ? (
          // Calibrado con lo que Apify cobró de verdad en tus corridas: la
          // tarifa de lista subestima porque no cuenta el compute.
          <span className="text-slate-400" title="Calculado con el costo real de tus últimas búsquedas, no con la tarifa de lista">
            a USD {quotes.normal.tarifaPor1k.toFixed(2)}/1.000 medidos en tu cuenta
          </span>
        ) : (
          quotes.normal?.breakdown?.length > 0 && (
            <span className="text-slate-400">
              {quotes.normal.breakdown.map((b) => `${b.concepto}: ${b.resultados}`).join(" · ")}
            </span>
          )
        )}
        {usage &&
          (usage.sinTopes ? (
            // Sin topes: el gasto se muestra igual. No es un freno, es saber
            // cuánto llevás — que sin límite importa más, no menos.
            <span className="ml-auto text-slate-500">
              Hoy: <b>{usage.searches}</b> búsquedas · <b>{usage.results.toLocaleString("es-CO")}</b> resultados ·{" "}
              <b>USD {usage.usd.toFixed(2)}</b> gastados
            </span>
          ) : (
            <span className={`ml-auto ${usage.resultsLeft === 0 ? "font-semibold text-quemada" : "text-slate-500"}`}>
              Hoy quedan <b>{usage.resultsLeft}</b> de {usage.limits.resultsPerDay} resultados · {usage.searches}
              {usage.limits.searchesPerDay ? `/${usage.limits.searchesPerDay}` : ""} búsquedas · USD{" "}
              {usage.usd.toFixed(2)} gastados
            </span>
          ))}
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading || !terms.length}
            title="La caché no vence sola: este es el único botón que vuelve a consultarle al proveedor (y gasta resultados del día)"
            className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
          >
            <RefreshCw size={12} /> Actualizar caché
          </button>
        )}
      </div>

      {/* Modal de añadir términos */}
      {showAddTermsModal && (
        <AddTermsModal
          suggestions={[]}
          catalog={{
            "Mis hashtags": terms,
            "Narrativa": ["storytelling", "historias personales", "viajes"],
            "IA y tecnología": ["inteligencia artificial", "machine learning", "programación"],
            "Mentalidad": ["productividad", "desarrollo personal", "hábitos"],
            "Negocios": ["emprendimiento", "marketing", "ventas"],
            "LATAM": ["culturalismo", "música latina", "arte"],
          }}
          selectedTerms={terms}
          maxTerms={maxTerms}
          onToggleTerm={toggleTerm}
          onClose={() => setShowAddTermsModal(false)}
        />
      )}
    </form>
  );
}
