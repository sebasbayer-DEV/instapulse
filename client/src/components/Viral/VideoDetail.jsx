// Vista detalle de un video del radar: el original embebido + sus metricas
// + la transcripcion + el analisis de estructura y el guion adaptado.
// Se abre como panel lateral sobre la grilla.
import { X, ExternalLink, Layers, Loader2, FileText, Users, Zap, TrendingUp, Calendar } from "lucide-react";
import ScriptView from "./ScriptView.jsx";
import { fmtViews, LANG_FLAG, LANG_NAME } from "../../lib/viralApi.js";
import { tx } from "../../lib/i18n.js";

// Los dos embeds oficiales que funcionan dentro de un iframe.
function embedUrl(item) {
  const raw = item.id.split(":")[1];
  if (item.platform === "instagram") return `https://www.instagram.com/reel/${raw}/embed/`;
  if (item.platform === "tiktok") return `https://www.tiktok.com/embed/v2/${raw}`;
  return null;
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
        <Icon size={11} /> {label}
      </div>
      <div className="mt-0.5 text-sm font-extrabold text-slate-900">{value}</div>
    </div>
  );
}

export default function VideoDetail({ item, result, adapting, onAdapt, onClose, onIdeaUpdated, onSentToPlanner, timing }) {
  if (!item) return null;
  const src = embedUrl(item);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-slate-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Encabezado */}
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur">
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold text-slate-900">
              @{item.authorUsername || tx("desconocido", "unknown")}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{item.platform === "tiktok" ? "TikTok" : "Instagram Reels"}</span>
              <span>·</span>
              <span title={tx(`Encontrado buscando en ${LANG_NAME[item.queryLang]}`, `Found searching in ${LANG_NAME[item.queryLang]}`)}>
                {LANG_FLAG[item.queryLang]} {LANG_NAME[item.queryLang] || item.queryLang}
              </span>
              {item.tema && (
                <>
                  <span>·</span>
                  <span>{item.tema}</span>
                </>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50"
              title={tx("Abrir el original", "Open the original")}
            >
              <ExternalLink size={15} />
            </a>
            <button onClick={onClose} className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100">
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="space-y-4 p-5">
          {/* Video embebido */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black">
            {src ? (
              <iframe
                src={src}
                title={tx("Video original", "Original video")}
                className="h-[560px] w-full"
                frameBorder="0"
                scrolling="no"
                allow="encrypted-media"
                allowFullScreen
              />
            ) : (
              <div className="p-10 text-center text-sm text-slate-400">
                {tx("No se puede embeber este video. Abrilo en la red original.", "This video can't be embedded. Open it on the original network.")}
              </div>
            )}
          </div>

          {/* Métricas */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat icon={TrendingUp} label={tx("Reproducciones", "Plays")} value={fmtViews(item.views)} />
            <Stat icon={Users} label={tx("Seguidores", "Followers")} value={item.authorFollowers ? fmtViews(item.authorFollowers) : "—"} />
            <Stat icon={Zap} label={tx("Amplificación", "Amplification")} value={item.ratio != null ? `${item.ratio}x` : "—"} />
            <Stat icon={Calendar} label={tx("Velocidad", "Velocity")} value={item.velocity != null ? `${fmtViews(item.velocity)}/${tx("día", "day")}` : "—"} />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {item.bajoUmbral && (
              <span className="rounded-full bg-alerta/20 px-2.5 py-1 font-bold text-amber-800">
                ⚠️ {tx("Menos de 1M de reproducciones", "Under 1M plays")}
              </span>
            )}
            <span className="rounded-full bg-accent/10 px-2.5 py-1 font-bold text-accent">
              {tx("Viralidad", "Virality")} {item.viralScore}
            </span>
            <span className="rounded-full bg-sana/15 px-2.5 py-1 font-bold text-emerald-700">
              Sebas Fit {item.fitScore ?? "—"}
            </span>
            {item.megaExcepcional && (
              <span className="rounded-full bg-ambar/15 px-2.5 py-1 font-bold text-ambar-dark">
                {tx("Cuenta gigante con ratio excepcional", "Huge account with an exceptional ratio")}
              </span>
            )}
            {item.variantes > 1 && (
              <span className="rounded-full bg-slate-200 px-2.5 py-1 font-semibold text-slate-600">
                {tx(`${item.variantes} versiones del mismo audio/formato`, `${item.variantes} versions of the same audio/format`)}
              </span>
            )}
            {item.fitWhy && <span className="text-slate-500">{item.fitWhy}</span>}
          </div>

          {item.caption && (
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">{tx("Caption original", "Original caption")}</div>
              <p className="whitespace-pre-wrap text-sm leading-snug text-slate-600">{item.caption}</p>
            </div>
          )}

          {/* Adaptación */}
          {!result && (
            <button
              onClick={onAdapt}
              disabled={adapting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white transition hover:bg-accent-dark disabled:opacity-60"
            >
              {adapting ? <Loader2 size={16} className="animate-spin" /> : <Layers size={16} />}
              {adapting ? tx("Transcribiendo y escribiendo el guion…", "Transcribing and writing the script…") : tx("Adaptar a mi estilo", "Adapt to my style")}
            </button>
          )}

          {result && (
            <>
              {/* Transcripción */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <FileText size={13} /> {tx("Transcripción del original", "Original transcript")}
                  </div>
                  <span className="text-[11px] text-slate-400">{result.transcriptSource}</span>
                </div>
                {result.transcript ? (
                  <p className="max-h-56 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                    {result.transcript}
                  </p>
                ) : (
                  <p className="text-sm text-slate-500">
                    {tx(
                      `No hay transcripción: ${result.transcriptNote}. El guion se construyó desde el caption, la duración y las métricas.`,
                      `No transcript: ${result.transcriptNote}. The script was built from the caption, the length and the metrics.`
                    )}
                  </p>
                )}
              </div>

              {/* `result.idea` viene del guardado automático: con su id, el
                  guion es editable, revisable y planificable acá mismo. */}
              <ScriptView
                adaptation={result.idea || result.adaptation}
                idea={result.idea}
                timing={timing}
                onUpdated={onIdeaUpdated}
                onSentToPlanner={onSentToPlanner}
              />

              <p className="pb-4 text-center text-xs text-slate-400">
                {tx(
                  `Guardado en tu biblioteca de Ideas como “${result.idea?.guion?.titulo || result.adaptation?.guion?.titulo}”.`,
                  `Saved to your Ideas library as “${result.idea?.guion?.titulo || result.adaptation?.guion?.titulo}”.`
                )}
              </p>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
