// MODULO 5 — Calculadora de tarifas: "¿cuánto debería cobrar?".
// Formula transparente (config en server/src/config/rateFormula.js):
//   tarifaBase = (alcancePromedioDelFormato / 1000) * CPM[nicho][pais]
//   tarifa = base * multiplicadorER * (1+derechos) * (1+exclusividad)
//   SIEMPRE se muestra un rango, nunca un numero unico.
import { useEffect, useMemo, useState } from "react";
import { Loader2, ChevronDown, Calculator, FileSignature } from "lucide-react";
import { getRatesConfig } from "../../lib/suiteApi.js";
import { fmtNum } from "../../lib/money.js";
import { tx } from "../../lib/i18n.js";

const FORMAT_KEYS = [
  { key: "REELS", get label() { return tx("Reel", "Reel"); } },
  { key: "CAROUSEL_ALBUM", get label() { return tx("Carrusel", "Carousel"); } },
  { key: "FEED", get label() { return tx("Post", "Post"); } },
  { key: "STORY", get label() { return tx("Historia", "Story"); } },
];

function Breakdown({ rows }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border-t border-slate-100 pt-2">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-[11px] font-semibold text-slate-500 hover:text-slate-700">
        {tx("¿Cómo se calculó?", "How was this calculated?")}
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
        {tx("Los módulos de la suite trabajan sobre tu cuenta real — ", "Suite modules work on your real account — ")}<b>{tx("no están disponibles en modo demo", "they are not available in demo mode")}</b>.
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
      fromLabel: tx("Calculadora de tarifas", "Rate calculator"),
      packages: [
        reel && { name: tx("Básico", "Basic"), deliverables: ["1 reel"], price: mid(reel), notes: "", recommended: false },
        reel && story && { name: tx("Recomendado", "Recommended"), deliverables: ["2 reels", tx("3 historias", "3 stories")], price: mid(reel) * 2 + mid(story) * 3, notes: "", recommended: true },
        reel && story && carousel && { name: "Premium", deliverables: ["3 reels", tx("5 historias", "5 stories"), tx("1 carrusel", "1 carousel")], price: mid(reel) * 3 + mid(story) * 5 + mid(carousel), notes: tx("Incluye derechos de uso por 3 meses", "Includes usage rights for 3 months"), recommended: false },
      ].filter(Boolean),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900">{tx("Calculadora de tarifas", "Rate calculator")}</h2>
        <p className="text-sm text-slate-600">{tx("¿Cuánto deberías cobrar? Rangos sugeridos a partir de tus métricas reales.", "How much should you charge? Suggested ranges based on your real metrics.")}</p>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-slate-600">
          {tx("Tu nicho", "Your niche")}
          <select value={nicho} onChange={(e) => setNicho(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-normal">
            {config.nichos.map((n) => <option key={n.value} value={n.value}>{n.label}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-600">
          {tx("País de tu audiencia principal", "Your main audience's country")}
          <select value={pais} onChange={(e) => setPais(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-normal">
            {config.paises.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </label>
        <div className="text-xs font-semibold text-slate-600">
          {tx("Extras", "Extras")}
          <div className="mt-1.5 space-y-1.5">
            <label className="flex items-center gap-2 font-normal text-slate-700">
              <input type="checkbox" checked={usageRights} onChange={(e) => setUsageRights(e.target.checked)} className="accent-accent" />
              {tx("Derechos de uso de imagen", "Image usage rights")} (+{Math.round(config.usageRightsSurcharge * 100)}%)
            </label>
            <label className="flex items-center gap-2 font-normal text-slate-700">
              <input type="checkbox" checked={exclusivity} onChange={(e) => setExclusivity(e.target.checked)} className="accent-accent" />
              {tx("Exclusividad de categoría", "Category exclusivity")} (+{Math.round(config.exclusivitySurcharge * 100)}%)
            </label>
          </div>
        </div>
        <label className="text-xs font-semibold text-slate-600">
          {tx("Tasa COP/USD (manual)", "COP/USD rate (manual)")}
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
                {r.estimated ? tx("alcance estimado", "estimated reach") : tx("alcance promedio", "average reach")}: {fmtNum(r.reach)}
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
                [tx(`CPM ${nicho} / ${pais} (estimación de mercado)`, `CPM ${nicho} / ${pais} (market estimate)`), tx(`$${fmtNum(r.cpm)} por 1.000`, `$${fmtNum(r.cpm)} per 1,000`)],
                [tx(`Tarifa base (${fmtNum(r.reach)} ÷ 1.000 × CPM)`, `Base rate (${fmtNum(r.reach)} ÷ 1,000 × CPM)`), `$${fmtNum(r.base)}`],
                [tx("Multiplicador por tu engagement", "Your engagement multiplier") + (r.erRatio ? ` (${stats?.avgEngagementRate}% vs benchmark)` : ""), `× ${r.erMult.toFixed(2)}`],
                ...(r.surcharges > 0 ? [[tx("Recargos (derechos/exclusividad)", "Surcharges (rights/exclusivity)"), `+ ${Math.round(r.surcharges * 100)}%`]] : []),
                [tx("Rango final", "Final range"), `−${Math.round(config.range.low * 100)}% / +${Math.round(config.range.high * 100)}%`],
              ]}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-lg text-[11px] italic text-slate-400">
          {tx("Rangos orientativos basados en tus métricas y promedios de mercado. Tu tarifa final depende de tu negociación.", "Guideline ranges based on your metrics and market averages. Your final rate depends on your negotiation.")}
        </p>
        {onUseInProposal && results.length > 0 && (
          <button onClick={useInProposal} className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark">
            <FileSignature size={14} /> {tx("Usar estas tarifas en una propuesta", "Use these rates in a proposal")}
          </button>
        )}
      </div>
    </div>
  );
}
