// MODULO 5 — Calculadora de tarifas: "¿cuánto debería cobrar?".
// Formula transparente (config en server/src/config/rateFormula.js):
//   tarifaBase = (alcancePromedioDelFormato / 1000) * CPM[nicho][pais]
//   tarifa = base * multiplicadorER * (1+derechos) * (1+exclusividad)
//   SIEMPRE se muestra un rango, nunca un numero unico.
import { useEffect, useMemo, useState } from "react";
import { Loader2, ChevronDown, Calculator, FileSignature } from "lucide-react";
import { getRatesConfig } from "../../lib/suiteApi.js";
import { fmtNum } from "../../lib/money.js";

const FORMAT_KEYS = [
  { key: "REELS", label: "Reel" },
  { key: "CAROUSEL_ALBUM", label: "Carrusel" },
  { key: "FEED", label: "Post" },
  { key: "STORY", label: "Historia" },
];

function Breakdown({ rows }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border-t border-slate-100 pt-2">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-[11px] font-semibold text-slate-500 hover:text-slate-700">
        ¿Cómo se calculó?
        <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-2 space-y-1">
          {rows.map(([label, value], i) => (
            <div key={i} className="flex justify-between text-[11px]">
              <span className="text-slate-500">{label}</span>
              <span className="font-semibold text-slate-800">{value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function RatesTab({ posts, stats, benchmark, isDemo, onUseInProposal }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);
  const [nicho, setNicho] = useState("otro");
  const [pais, setPais] = useState("co");
  const [usageRights, setUsageRights] = useState(false);
  const [exclusivity, setExclusivity] = useState(false);
  const [usdRate, setUsdRate] = useState("");

  useEffect(() => {
    if (isDemo) return;
    getRatesConfig()
      .then((c) => {
        setConfig(c);
        setUsdRate(String(c.defaultUsdRate));
      })
      .catch((e) => setError(e.message));
  }, [isDemo]);

  // Alcance promedio por formato, calculado de los posts reales cargados.
  const reachByFormat = useMemo(() => {
    const acc = {};
    for (const p of posts || []) {
      const k = p.mediaProductType || "FEED";
      (acc[k] = acc[k] || []).push(p.insights?.reach || 0);
    }
    const avg = {};
    for (const [k, arr] of Object.entries(acc)) avg[k] = arr.reduce((a, b) => a + b, 0) / arr.length;
    return avg;
  }, [posts]);

  const results = useMemo(() => {
    if (!config) return [];
    const cpm = config.cpmTable[nicho]?.[pais] ?? config.cpmTable.otro.otro_pais;

    // Multiplicador de ER vs benchmark (punto medio del rango sano), acotado.
    let erMult = 1;
    let erRatio = null;
    const range = benchmark?.engagementRange;
    if (Array.isArray(range) && range.length === 2 && stats?.avgEngagementRate > 0) {
      const mid = (Number(range[0]) + Number(range[1])) / 2;
      if (mid > 0) {
        erRatio = stats.avgEngagementRate / mid;
        erMult = Math.min(config.erMultiplier.max, Math.max(config.erMultiplier.min, erRatio));
      }
    }

    const surcharges = (usageRights ? config.usageRightsSurcharge : 0) + (exclusivity ? config.exclusivitySurcharge : 0);

    return FORMAT_KEYS.map(({ key, label }) => {
      let reach = reachByFormat[key];
      let estimated = false;
      if (!reach && key === "STORY") {
        const base = reachByFormat.FEED || reachByFormat.CAROUSEL_ALBUM || stats?.meanReach || 0;
        reach = base * config.storyReachFactor;
        estimated = true;
      }
      if (!reach) {
        reach = stats?.meanReach || 0;
        estimated = true;
      }
      if (!reach) return null;

      const base = (reach / 1000) * cpm;
      const final = base * erMult * (1 + surcharges);
      const low = final * (1 - config.range.low);
      const high = final * (1 + config.range.high);

      return {
        key, label, reach: Math.round(reach), estimated,
        cpm, erMult, erRatio, surcharges, base, low, high,
      };
    }).filter(Boolean);
  }, [config, nicho, pais, usageRights, exclusivity, reachByFormat, stats, benchmark]);

  if (isDemo) {
    return (
      <div className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5 text-sm text-slate-700">
        Los módulos de la suite trabajan sobre tu cuenta real — <b>no están disponibles en modo demo</b>.
      </div>
    );
  }
  if (error) return <p className="text-sm text-quemada">⚠️ {error}</p>;
  if (!config) return <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-slate-400" /></div>;

  const usd = Number(usdRate) > 0 ? Number(usdRate) : config.defaultUsdRate;

  const useInProposal = () => {
    const reel = results.find((r) => r.key === "REELS");
    const story = results.find((r) => r.key === "STORY");
    const carousel = results.find((r) => r.key === "CAROUSEL_ALBUM") || results.find((r) => r.key === "FEED");
    const mid = (r) => Math.round((r.low + r.high) / 2 / 10000) * 10000;
    onUseInProposal?.({
      fromLabel: "Calculadora de tarifas",
      packages: [
        reel && { name: "Básico", deliverables: ["1 reel"], price: mid(reel), notes: "", recommended: false },
        reel && story && { name: "Recomendado", deliverables: ["2 reels", "3 historias"], price: mid(reel) * 2 + mid(story) * 3, notes: "", recommended: true },
        reel && story && carousel && { name: "Premium", deliverables: ["3 reels", "5 historias", "1 carrusel"], price: mid(reel) * 3 + mid(story) * 5 + mid(carousel), notes: "Incluye derechos de uso por 3 meses", recommended: false },
      ].filter(Boolean),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900">Calculadora de tarifas</h2>
        <p className="text-sm text-slate-600">¿Cuánto deberías cobrar? Rangos sugeridos a partir de tus métricas reales.</p>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-slate-600">
          Tu nicho
          <select value={nicho} onChange={(e) => setNicho(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-normal">
            {config.nichos.map((n) => <option key={n.value} value={n.value}>{n.label}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-600">
          País de tu audiencia principal
          <select value={pais} onChange={(e) => setPais(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-normal">
            {config.paises.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </label>
        <div className="text-xs font-semibold text-slate-600">
          Extras
          <div className="mt-1.5 space-y-1.5">
            <label className="flex items-center gap-2 font-normal text-slate-700">
              <input type="checkbox" checked={usageRights} onChange={(e) => setUsageRights(e.target.checked)} className="accent-accent" />
              Derechos de uso de imagen (+{Math.round(config.usageRightsSurcharge * 100)}%)
            </label>
            <label className="flex items-center gap-2 font-normal text-slate-700">
              <input type="checkbox" checked={exclusivity} onChange={(e) => setExclusivity(e.target.checked)} className="accent-accent" />
              Exclusividad de categoría (+{Math.round(config.exclusivitySurcharge * 100)}%)
            </label>
          </div>
        </div>
        <label className="text-xs font-semibold text-slate-600">
          Tasa COP/USD (manual)
          <input value={usdRate} onChange={(e) => setUsdRate(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-normal" />
        </label>
      </div>

      {/* Cards por formato */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {results.map((r) => (
          <div key={r.key} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">{r.label}</span>
              <span className="text-[10px] text-slate-400">
                alcance {r.estimated ? "estimado" : "promedio"}: {fmtNum(r.reach)}
              </span>
            </div>
            <div className="mt-2 text-xl font-extrabold text-accent">
              ${fmtNum(r.low)} — ${fmtNum(r.high)} <span className="text-xs font-semibold text-slate-500">COP</span>
            </div>
            <div className="text-xs text-slate-500">
              ≈ ${(r.low / usd).toFixed(0)} — ${(r.high / usd).toFixed(0)} USD
            </div>
            <Breakdown
              rows={[
                [`CPM ${nicho} / ${pais} (estimación de mercado)`, `$${fmtNum(r.cpm)} por 1.000`],
                [`Tarifa base (${fmtNum(r.reach)} ÷ 1.000 × CPM)`, `$${fmtNum(r.base)}`],
                ["Multiplicador por tu engagement" + (r.erRatio ? ` (${stats?.avgEngagementRate}% vs benchmark)` : ""), `× ${r.erMult.toFixed(2)}`],
                ...(r.surcharges > 0 ? [["Recargos (derechos/exclusividad)", `+ ${Math.round(r.surcharges * 100)}%`]] : []),
                ["Rango final", `−${Math.round(config.range.low * 100)}% / +${Math.round(config.range.high * 100)}%`],
              ]}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-lg text-[11px] italic text-slate-400">
          Rangos orientativos basados en tus métricas y promedios de mercado. Tu tarifa final depende de tu negociación.
        </p>
        {onUseInProposal && results.length > 0 && (
          <button onClick={useInProposal} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
            <FileSignature size={14} /> Usar estas tarifas en una propuesta
          </button>
        )}
      </div>
    </div>
  );
}
