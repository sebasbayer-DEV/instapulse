// Tab "Metricas detalladas": todas las metricas crudas que la Graph API
// devolvio para este post (sin inventar ninguna que no venga en insights).
import { fmtNumber } from "../../lib/categoryStats.js";
import { tx } from "../../lib/i18n.js";

const METRIC_LABEL = () => ({
  reach: tx("Alcance", "Reach"),
  likes: tx("Me gusta", "Likes"),
  comments: tx("Comentarios", "Comments"),
  saved: tx("Guardados", "Saves"),
  shares: tx("Compartidos", "Shares"),
  total_interactions: tx("Interacciones totales", "Total interactions"),
  views: tx("Reproducciones", "Views"),
  replies: tx("Respuestas", "Replies"),
});

export default function PostMetricsTab({ post }) {
  const insights = post.insights || {};
  const entries = Object.entries(insights).filter(([, v]) => typeof v === "number");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {entries.map(([key, value]) => (
          <div key={key} className="rounded-xl border border-slate-200 bg-white shadow-sm p-3">
            <div className="text-[11px] uppercase tracking-wide text-slate-600">{METRIC_LABEL()[key] || key}</div>
            <div className="mt-1 text-xl font-extrabold text-slate-900">{fmtNumber(value)}</div>
          </div>
        ))}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-3">
          <div className="text-[11px] uppercase tracking-wide text-slate-600">Engagement rate</div>
          <div className="mt-1 text-xl font-extrabold text-slate-900">{post.engagementRate != null ? `${post.engagementRate}%` : "—"}</div>
        </div>
      </div>

      {post.insightsError && (
        <p className="rounded-lg border border-alerta/30 bg-alerta/10 px-3 py-2 text-xs text-alerta">
          ⚠️ {tx("La Graph API no devolvió insights completos para este post:", "The Graph API didn't return full insights for this post:")} {post.insightsError.message}
        </p>
      )}

      {post.reason && (
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm p-3 text-sm text-slate-600">
          <span className="font-semibold text-slate-800">{tx("Diagnóstico: ", "Diagnosis: ")}</span>
          {post.reason}
        </div>
      )}

      {post.insightsUsedMetrics?.length > 0 && (
        <p className="text-xs text-slate-600">{tx("Métricas consultadas:", "Metrics queried:")} {post.insightsUsedMetrics.join(", ")}</p>
      )}
    </div>
  );
}
