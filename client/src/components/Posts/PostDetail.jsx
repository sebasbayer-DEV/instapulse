// Detalle de una publicacion: header + tabs (Resumen/Metricas/Transcripcion/Notas).
import { useMemo, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import PostSummaryTab from "./PostSummaryTab.jsx";
import PostMetricsTab from "./PostMetricsTab.jsx";
import PostTranscriptTab from "./PostTranscriptTab.jsx";
import PostNotesTab from "./PostNotesTab.jsx";
import { tx, locale } from "../../lib/i18n.js";

const TIPO_LABEL = () => ({ REELS: "Reel", FEED: "Post", STORY: tx("Historia", "Story") });
const TABS = () => [
  { id: "resumen", label: tx("Resumen", "Summary") },
  { id: "metricas", label: tx("Métricas detalladas", "Detailed metrics") },
  { id: "transcripcion", label: tx("Transcripción", "Transcript") },
  { id: "notas", label: tx("Notas", "Notes") },
];

export default function PostDetail({ post, posts, categorization, onBack }) {
  const [tab, setTab] = useState("resumen");

  const { categoria, hook } = useMemo(() => {
    if (!categorization?.ok) return {};
    const categoria = categorization.categorias?.find((c) => c.postIds?.includes(post.id))?.nombre;
    const hook = categorization.hooks?.find((h) => h.postIds?.includes(post.id))?.nombre;
    return { categoria, hook };
  }, [categorization, post.id]);

  const href = post.permalink && post.permalink !== "https://instagram.com" ? post.permalink : null;
  const date = post.timestamp ? new Date(post.timestamp) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <button onClick={onBack} className="no-print mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-600">
            <ArrowLeft size={14} /> {tx("Volver a la lista", "Back to list")}
          </button>
          <h2 className="truncate text-xl font-extrabold text-slate-900">
            {post.caption ? post.caption.split("\n")[0].slice(0, 80) : tx("(sin título)", "(untitled)")}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{TIPO_LABEL()[post.mediaProductType] || "Post"}</span>
            {categoria && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{categoria}</span>}
            {hook && <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] text-indigo-600">🪝 {hook}</span>}
            {date && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                {date.toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "numeric" })} · {date.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </div>
        </div>
        {href && (
          <a href={href} target="_blank" rel="noreferrer" className="no-print flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            {tx("Ver en Instagram", "View on Instagram")} <ExternalLink size={13} />
          </a>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
        <div className="mb-4 flex flex-wrap gap-1 border-b border-slate-200 pb-2">
          {TABS().map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${tab === t.id ? "bg-accent text-white" : "text-slate-600 hover:text-slate-700"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "resumen" && <PostSummaryTab post={post} posts={posts} />}
        {tab === "metricas" && <PostMetricsTab post={post} />}
        {tab === "transcripcion" && <PostTranscriptTab post={post} />}
        {tab === "notas" && <PostNotesTab post={post} />}
      </div>
    </div>
  );
}
