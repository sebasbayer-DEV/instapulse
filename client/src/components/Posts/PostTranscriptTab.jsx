// Tab "Transcripcion": texto plano (Deepgram no da timestamps por palabra hoy)
// + boton para transcribir este video puntual + descargar .txt.
import { useState } from "react";
import { Mic, Loader2, Download } from "lucide-react";
import { transcribeOnePost } from "../../lib/api.js";
import { tx } from "../../lib/i18n.js";

function downloadTxt(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function PostTranscriptTab({ post }) {
  const [transcript, setTranscript] = useState(post.transcript || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const canTranscribe = post.mediaProductType === "REELS" || post.mediaType === "VIDEO";

  const transcribe = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await transcribeOnePost(post.id);
      setTranscript(r.transcript || "");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!canTranscribe) {
    return <p className="text-slate-600">{tx("Este tipo de publicación no tiene audio para transcribir.", "This type of post has no audio to transcribe.")}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-600">{tx("Transcripción", "Transcript")}</h3>
        <div className="no-print flex items-center gap-2">
          <button
            onClick={transcribe}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent-light hover:bg-accent/20 disabled:opacity-50"
          >
            {loading ? <Loader2 size={13} className="animate-spin" /> : <Mic size={13} />}
            {loading ? tx("Transcribiendo…", "Transcribing…") : transcript ? tx("Volver a transcribir", "Transcribe again") : tx("Transcribir este video", "Transcribe this video")}
          </button>
          {transcript && (
            <button
              onClick={() => downloadTxt(`transcripcion-${post.id}.txt`, transcript)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Download size={13} /> {tx("Descargar .txt", "Download .txt")}
            </button>
          )}
        </div>
      </div>

      {error && <p className="text-xs text-quemada">⚠️ {error}</p>}

      {transcript ? (
        <p className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-white shadow-sm p-4 text-sm leading-relaxed text-slate-700">
          {transcript}
        </p>
      ) : (
        !loading && <p className="text-sm text-slate-500">{tx("Este video todavía no fue transcrito.", "This video hasn't been transcribed yet.")}</p>
      )}
    </div>
  );
}
