// Tres tarjetas resumen con enlaces reales a donde vive el detalle completo.
import { tx } from "../../lib/i18n.js";
function Rank({ n }) {
  return <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">{n}</span>;
}

function QuickCard({ title, items, emptyText, cta, onCta }) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <h3 className="mb-3 text-sm font-bold text-slate-900">{title}</h3>
      <div className="flex-1 space-y-2">
        {items.length ? (
          items.map((it, i) => (
            <div key={i} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-2 text-slate-600">
                <Rank n={i + 1} />
                <span className="truncate">{it.label}</span>
              </span>
              <span className="shrink-0 font-semibold text-sana">{it.value}</span>
            </div>
          ))
        ) : (
          <p className="text-xs text-slate-500">{emptyText}</p>
        )}
      </div>
      {onCta && (
        <button onClick={onCta} className="no-print mt-3 w-full rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
          {cta}
        </button>
      )}
    </div>
  );
}

export default function QuickLinksRow({ hooks, hashtags, bestRanges, onGoToHooks, onGoToHashtags, onGoToTimes }) {
  const hookItems = (hooks || []).slice(0, 3).map((h) => ({ label: h.nombre, value: `${h.avgER}% ER` }));
  const hashtagItems = (hashtags || []).slice(0, 3).map((t) => ({ label: t.tag, value: `${t.avgER}% ER` }));
  const timeItems = (bestRanges || []).slice(0, 3).map((r) => ({ label: `${r.label} (${r.hours})`, value: `${r.avgER}% ER` }));

  return (
    <div className="grid grid-cols-1 gap-4">
      <QuickCard title={tx("Hooks que mejor funcionan", "Top-performing hooks")} items={hookItems} emptyText={tx("Analiza tu contenido con IA para ver esto.", "Analyze your content with AI to see this.")} cta={tx("Ver análisis completo", "View full analysis")} onCta={onGoToHooks} />
      <QuickCard title={tx("Hashtags que más te impulsan", "Hashtags that boost you most")} items={hashtagItems} emptyText={tx("Sin hashtags suficientes.", "Not enough hashtags.")} cta={tx("Ver todos los hashtags", "View all hashtags")} onCta={onGoToHashtags} />
      <QuickCard title={tx("Mejores horas para publicar", "Best times to post")} items={timeItems} emptyText={tx("Aún no hay patrón de horario.", "No timing pattern yet.")} cta={tx("Ver calendario completo", "View full calendar")} onCta={onGoToTimes} />
    </div>
  );
}
