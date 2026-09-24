// Sub-pestana "Hashtags": ranking real por uso, con ER y alcance promedio.
import { tx, locale } from "../../lib/i18n.js";
export default function HashtagsTab({ hashtags }) {
  if (!hashtags || hashtags.insuficiente) return <p className="text-slate-600">{tx("Sin hashtags para analizar.", "No hashtags to analyze.")}</p>;
  const { top, mejores, peores, recomendacion } = hashtags;
  const maxER = Math.max(...top.map((t) => t.avgER), 0.01);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
        <h3 className="mb-3 text-sm font-bold text-slate-900">{tx("Tus hashtags más usados", "Your most-used hashtags")}</h3>
        <div className="space-y-2">
          {top.map((t) => (
            <div key={t.tag} className="flex items-center gap-2 text-xs">
              <span className="w-32 shrink-0 truncate font-medium text-slate-700">{t.tag}</span>
              <span className="w-10 shrink-0 text-slate-500">{t.count}×</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-fuchsia-500" style={{ width: `${(t.avgER / maxER) * 100}%` }} />
              </div>
              <span className="w-28 shrink-0 text-right text-slate-600">
                {t.avgER}% · {t.avgReach.toLocaleString(locale())}
              </span>
            </div>
          ))}
        </div>
      </div>

      {(mejores?.length > 0 || peores?.length > 0) && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
          <div className="flex flex-wrap gap-2">
            {mejores?.map((t) => (
              <span key={t.tag} className="rounded-full bg-sana/15 px-2.5 py-1 text-xs font-semibold text-sana">
                ✓ {t.tag} · {t.avgER}%
              </span>
            ))}
            {peores?.map((t) => (
              <span key={t.tag} className="rounded-full bg-quemada/15 px-2.5 py-1 text-xs font-semibold text-quemada">
                ✕ {t.tag} · {t.avgER}%
              </span>
            ))}
          </div>
          {recomendacion && <p className="mt-3 text-xs text-sky-600">💡 {recomendacion}</p>}
        </div>
      )}
    </div>
  );
}
