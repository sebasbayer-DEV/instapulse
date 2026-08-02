// ============================================================
//  Video de referencia de una pieza del planificador.
//
//  Es el radar viral, pero al revés: en vez de que la app encuentre el
//  video, el creador lo encontró a mano y lo pega acá. De ahí sale lo
//  mismo — transcripción y guion adaptado a su voz.
//
//  Dos botones y no uno, a propósito: transcribir le paga al proveedor y
//  adaptar le paga al modelo. Se transcribe, se LEE lo que dice el video,
//  y recién ahí se decide si vale la pena adaptarlo. Adaptar a ciegas es
//  la forma más fácil de gastar en un video que no servía.
// ============================================================
import { useState } from "react";
import { Link2, FileText, Layers, Loader2, ExternalLink, Check, AlertTriangle } from "lucide-react";
import { transcribeReference, adaptReference } from "../../lib/api.js";

export default function ReferenceVideo({ item, onItemUpdated, onIdeaCreated }) {
  const [url, setUrl] = useState(item.refUrl || "");
  const [transcribiendo, setTranscribiendo] = useState(false);
  const [adaptando, setAdaptando] = useState(false);
  const [error, setError] = useState(null);
  const [listo, setListo] = useState(null); // { rellenados, respetados }

  const transcript = item.refTranscript || "";
  const yaAdaptado = !!item.refIdeaId;
  const urlValida = /tiktok\.com|instagram\.com/i.test(url);

  const transcribir = async () => {
    setTranscribiendo(true);
    setError(null);
    try {
      const r = await transcribeReference(item.id, url.trim());
      onItemUpdated(r.item);
    } catch (e) {
      setError(e.message);
    } finally {
      setTranscribiendo(false);
    }
  };

  const adaptar = async () => {
    setAdaptando(true);
    setError(null);
    try {
      const r = await adaptReference(item.id);
      onItemUpdated(r.item);
      onIdeaCreated?.(r);
      setListo({ rellenados: r.rellenados || [], respetados: r.respetados || [] });
    } catch (e) {
      setError(e.message);
    } finally {
      setAdaptando(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <Link2 size={13} /> Video de referencia
        </span>
        <span className="text-[11px] text-slate-500">
          Pegá el enlace de un TikTok o Reel y lo transcribo. Después lo adapto a tu estilo, igual que en el radar.
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.tiktok.com/@alguien/video/…"
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
        />
        {item.refUrl && (
          <a
            href={item.refUrl}
            target="_blank"
            rel="noreferrer"
            title="Ver el video guardado"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:text-slate-700"
          >
            <ExternalLink size={14} />
          </a>
        )}
        <button
          onClick={transcribir}
          disabled={!urlValida || transcribiendo}
          title={urlValida ? "Consulta el video una vez (centavos)" : "Tiene que ser un enlace de TikTok o Instagram"}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
        >
          {transcribiendo ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
          {transcribiendo ? "Transcribiendo…" : transcript ? "Volver a transcribir" : "Transcribir"}
        </button>
      </div>

      {error && (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-quemada/40 bg-quemada/10 px-2.5 py-2 text-xs text-slate-700">
          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-quemada" />
          <span>{error}</span>
        </div>
      )}

      {transcript && (
        <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Lo que dice el video</span>
            {item.refTranscriptSource && <span className="text-[11px] text-slate-400">{item.refTranscriptSource}</span>}
            <button
              onClick={adaptar}
              disabled={adaptando}
              className="ml-auto flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white transition hover:bg-accent-dark disabled:opacity-50"
            >
              {adaptando ? <Loader2 size={13} className="animate-spin" /> : <Layers size={13} />}
              {adaptando ? "Escribiendo el guion…" : yaAdaptado ? "Volver a adaptar" : "Adaptar a mi estilo"}
            </button>
          </div>
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
            {transcript}
          </p>
        </div>
      )}

      {(listo || yaAdaptado) && (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-sana/40 bg-sana/10 px-2.5 py-2 text-xs text-emerald-800">
          <Check size={13} className="mt-0.5 shrink-0" />
          <span>
            La adaptación quedó en tu biblioteca de <b>Ideas</b>.
            {listo?.rellenados?.length > 0 && <> Se cargaron los campos vacíos: <b>{listo.rellenados.join(", ")}</b>.</>}
            {/* Lo escrito a mano no se pisa: se dice cuál se respetó para que
                el creador sepa dónde está la version nueva si la quiere. */}
            {listo?.respetados?.length > 0 && (
              <>
                {" "}Dejé intacto lo que ya tenías en <b>{listo.respetados.join(", ")}</b> — la versión nueva está en
                Ideas por si querés copiar algo.
              </>
            )}
          </span>
        </div>
      )}
    </div>
  );
}
