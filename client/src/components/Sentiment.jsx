// Fase 9: sentimiento de comentarios (tono, temas, preguntas frecuentes, spam).
import { tx } from "../lib/i18n.js";

function Donut({ pos, neu, neg }) {
  // Barra apilada horizontal simple (evita dependencias extra).
  return (
    <div>
      <div className="flex h-4 w-full overflow-hidden rounded-full">
        <div className="bg-sana" style={{ width: `${pos}%` }} title={tx(`Positivo ${pos}%`, `Positive ${pos}%`)} />
        <div className="bg-slate-500" style={{ width: `${neu}%` }} title={tx(`Neutro ${neu}%`, `Neutral ${neu}%`)} />
        <div className="bg-quemada" style={{ width: `${neg}%` }} title={tx(`Negativo ${neg}%`, `Negative ${neg}%`)} />
      </div>
      <div className="mt-1 flex justify-between text-[11px]">
        <span className="text-sana">😊 {tx("Positivo", "Positive")} {pos}%</span>
        <span className="text-slate-600">😐 {tx("Neutro", "Neutral")} {neu}%</span>
        <span className="text-quemada">😠 {tx("Negativo", "Negative")} {neg}%</span>
      </div>
    </div>
  );
}

export default function Sentiment({ sentiment, onAnalyze, loading, demo }) {
  if (!sentiment || !sentiment.ok) {
    return (
      <div className="space-y-3">
        <p className="text-slate-600">
          {tx(
            "Analiza los comentarios reales de tus posts para saber cómo se siente tu audiencia y qué preguntan.",
            "Analyze the real comments on your posts to see how your audience feels and what they ask."
          )}
        </p>
        {!demo && (
          <button
            onClick={onAnalyze}
            disabled={loading}
            className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40 no-print"
          >
            {loading ? tx("Analizando comentarios…", "Analyzing comments…") : tx("💬 Analizar comentarios con IA", "💬 Analyze comments with AI")}
          </button>
        )}
      </div>
    );
  }

  const s = sentiment;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">{s.resumen}</p>
        {!demo && (
          <button
            onClick={onAnalyze}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-200 disabled:opacity-40 no-print"
          >
            {loading ? tx("Actualizando…", "Updating…") : tx("↻ Re-analizar", "↻ Re-analyze")}
          </button>
        )}
      </div>

      <div>
        <div className="mb-1 text-xs font-semibold text-slate-600">
          {tx(
            `Tono general · ${s.totalComentarios} comentarios de ${s.postsAnalizados} posts`,
            `Overall tone · ${s.totalComentarios} comments from ${s.postsAnalizados} posts`
          )}
        </div>
        <Donut pos={Math.round(s.sentimiento.positivo)} neu={Math.round(s.sentimiento.neutro)} neg={Math.round(s.sentimiento.negativo)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {s.temasPositivos?.length > 0 && (
          <div>
            <div className="mb-1.5 text-xs font-semibold text-sana">{tx("✓ Lo que elogian", "✓ What they praise")}</div>
            <div className="flex flex-wrap gap-1.5">
              {s.temasPositivos.map((t, i) => (
                <span key={i} className="rounded-full bg-sana/15 px-2 py-0.5 text-xs text-sana">{t}</span>
              ))}
            </div>
          </div>
        )}
        {s.temasNegativos?.length > 0 && (
          <div>
            <div className="mb-1.5 text-xs font-semibold text-quemada">{tx("✕ Lo que critican", "✕ What they criticize")}</div>
            <div className="flex flex-wrap gap-1.5">
              {s.temasNegativos.map((t, i) => (
                <span key={i} className="rounded-full bg-quemada/15 px-2 py-0.5 text-xs text-quemada">{t}</span>
              ))}
            </div>
          </div>
        )}
        {s.preguntasFrecuentes?.length > 0 && (
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-600">{tx("❓ Lo que más pregunta tu audiencia", "❓ What your audience asks most")}</div>
            <div className="space-y-1.5">
              {s.preguntasFrecuentes.map((q, i) => (
                <div key={i} className="rounded-lg border border-slate-200 bg-white shadow-sm p-2.5">
                  <div className="text-xs font-semibold text-slate-800">“{q.pregunta}”</div>
                  <div className="mt-1 text-[11px] text-sky-600">💡 {q.ideaContenido}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {s.recomendaciones?.length > 0 && (
        <ul className="space-y-1 text-sm">
          {s.recomendaciones.map((r, i) => (
            <li key={i} className="flex gap-2 text-slate-700">
              <span className="text-sky-600">→</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      )}

      {s.spam?.cantidad > 0 && (
        <div className="rounded-lg border border-alerta/30 bg-alerta/10 px-3 py-2 text-xs text-alerta">
          🚨 {tx(`${s.spam.cantidad} comentario(s) parecen spam/troll.`, `${s.spam.cantidad} comment(s) look like spam/trolling.`)}
          {s.spam.ejemplos?.length > 0 && <span className="text-slate-600"> {tx("Ej:", "e.g.")} “{s.spam.ejemplos[0]}”</span>}
        </div>
      )}
    </div>
  );
}
