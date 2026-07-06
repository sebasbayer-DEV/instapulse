// Sub-pestana "Captions": promedios + comparaciones CTA/emojis + insights reales.
function CompareBar({ label, a, b }) {
  const aWins = a.avgER >= b.avgER;
  const max = Math.max(a.avgER, b.avgER, 0.01);
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-3">
      <div className="mb-2 text-xs font-semibold text-slate-600">{label}</div>
      <div className="grid grid-cols-2 gap-2">
        {[a, b].map((x, i) => {
          const win = (i === 0) === aWins;
          return (
            <div key={i} className={`rounded-lg border p-2 text-center ${win ? "border-sana/40 bg-sana/10" : "border-slate-200 bg-slate-100"}`}>
              <div className={`text-lg font-bold ${win ? "text-sana" : "text-slate-600"}`}>{x.avgER}%</div>
              <div className="text-[11px] text-slate-500">
                {x.etiqueta} ({x.count})
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${win ? "bg-sana" : "bg-slate-600"}`} style={{ width: `${(x.avgER / max) * 100}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function CaptionsTab({ captions }) {
  if (!captions || captions.insuficiente) return <p className="text-slate-600">Pocos captions para analizar.</p>;
  const { promedios, cta, emoji, insights } = captions;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4 rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
        <div>
          <div className="text-2xl font-extrabold text-slate-900">{promedios.words}</div>
          <div className="text-[11px] text-slate-500">palabras promedio</div>
        </div>
        <div>
          <div className="text-2xl font-extrabold text-slate-900">{promedios.emojis}</div>
          <div className="text-[11px] text-slate-500">emojis promedio</div>
        </div>
        <div>
          <div className="text-2xl font-extrabold text-slate-900">{promedios.pctConCTA}%</div>
          <div className="text-[11px] text-slate-500">con llamado a la acción</div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <CompareBar label="Con CTA vs. sin CTA" a={{ etiqueta: "Con CTA", ...cta.con }} b={{ etiqueta: "Sin CTA", ...cta.sin }} />
        <CompareBar label="Con emojis vs. sin emojis" a={{ etiqueta: "Con emojis", ...emoji.con }} b={{ etiqueta: "Sin emojis", ...emoji.sin }} />
      </div>

      {insights?.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
          <ul className="space-y-1.5 text-sm">
            {insights.map((i, k) => (
              <li key={k} className="flex gap-2 text-slate-700">
                <span className="text-sana">✓</span>
                <span>{i}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
