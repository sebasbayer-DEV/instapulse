// Tab "Metricas detalladas": todas las metricas crudas que la Graph API
// devolvio para este post (sin inventar ninguna que no venga en insights).
import { fmtNumber } from "../../lib/categoryStats.js";

const METRIC_LABEL = {
  reach: "Alcance",
  likes: "Me gusta",
  comments: "Comentarios",
  saved: "Guardados",
  shares: "Compartidos",
  total_interactions: "Interacciones totales",
  views: "Reproducciones",
  replies: "Respuestas",
};

export default function PostMetricsTab({ post }) {
  const insights = post.insights || {};
  const entries = Object.entries(insights).filter(([, v]) => typeof v === "number");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {entries.map(([key, value]) => (
          <div key={key} className="rounded-xl border border-slate-200 bg-white shadow-sm p-3">
            <div className="text-[11px] uppercase tracking-wide text-slate-600">{METRIC_LABEL[key] || key}</div>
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
          ⚠️ La Graph API no devolvió insights completos para este post: {post.insightsError.message}
        </p>
      )}

      {post.reason && (
        <div className="rounded-lg border border-slate-200 bg-white shadow-sm p-3 text-sm text-slate-600">
          <span className="font-semibold text-slate-800">Diagnóstico: </span>
          {post.reason}
        </div>
      )}

      {post.insightsUsedMetrics?.length > 0 && (
        <p className="text-xs text-slate-600">Métricas consultadas: {post.insightsUsedMetrics.join(", ")}</p>
      )}
    </div>
  );
}
