// Tab "Resumen" del detalle de una publicacion: preview, metricas reales
// (comparadas contra el promedio real de la cuenta, no un periodo inventado),
// score de rendimiento (percentil real contra posts del mismo tipo), dona de
// interacciones y el resumen inteligente generado por IA.
import { useState } from "react";
import { ExternalLink, Sparkles, Loader2, RefreshCw } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { fmtNumber } from "../../lib/categoryStats.js";
import { generatePostInsight } from "../../lib/api.js";

// Validado con el validador de paletas (dataviz skill) contra superficie oscura.
const INTERACTION_COLOR = { likes: "#e11d48", comments: "#0284c7", saved: "#d97706", shares: "#6366f1", otros: "#0d9488" };

function StatMini({ label, value, note, noteTone = "text-slate-500" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-3">
      <div className="text-[11px] uppercase tracking-wide text-slate-600">{label}</div>
      <div className="mt-1 text-xl font-extrabold text-slate-900">{value}</div>
      {note && <div className={`mt-1 text-[11px] font-semibold ${noteTone}`}>{note}</div>}
    </div>
  );
}

function scoreBucket(pct) {
  if (pct >= 75) return { label: "Excelente", tone: "text-sky-600", stroke: "#0284c7" };
  if (pct >= 50) return { label: "Muy bueno", tone: "text-sana", stroke: "#22c55e" };
  if (pct >= 25) return { label: "Regular", tone: "text-alerta", stroke: "#f59e0b" };
  return { label: "Bajo", tone: "text-quemada", stroke: "#ef4444" };
}

function PerformanceCard({ post, posts }) {
  const peers = posts.filter((p) => p.mediaProductType === post.mediaProductType && p.engagementRate != null);
  if (!peers.length || post.engagementRate == null) {
    return <p className="text-sm text-slate-500">No hay suficientes publicaciones del mismo tipo para comparar.</p>;
  }
  const below = peers.filter((p) => p.engagementRate <= post.engagementRate).length;
  const pct = Math.round((below / peers.length) * 100);
  const b = scoreBucket(pct);
  const score = (pct / 10).toFixed(1);

  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white shadow-sm p-4">
      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(${b.stroke} ${pct}%, #e2e8f0 0)` }}>
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-sm font-extrabold text-slate-900">
          {score}
        </div>
      </div>
      <div>
        <div className={`text-sm font-bold ${b.tone}`}>{b.label}</div>
        <p className="text-xs text-slate-600">
          Superó al {pct}% de tus publicaciones {post.mediaProductType === "REELS" ? "Reels" : post.mediaProductType === "STORY" ? "Historias" : "Post"} similares (por engagement rate).
        </p>
      </div>
    </div>
  );
}

function InteractionsDonut({ post }) {
  const likes = post.insights?.likes ?? post.likeCount ?? 0;
  const comments = post.insights?.comments ?? post.commentsCount ?? 0;
  const saved = post.insights?.saved || 0;
  const shares = post.insights?.shares || 0;
  const total = post.insights?.total_interactions;
  const known = likes + comments + saved + shares;
  const otros = typeof total === "number" ? Math.max(0, total - known) : 0;

  const data = [
    { key: "likes", label: "Me gusta", value: likes },
    { key: "comments", label: "Comentarios", value: comments },
    { key: "saved", label: "Guardados", value: saved },
    { key: "shares", label: "Compartidos", value: shares },
    otros > 0 ? { key: "otros", label: "Otros", value: otros } : null,
  ].filter((d) => d && d.value > 0);

  if (!data.length) return <p className="text-sm text-slate-500">Sin datos de interacciones.</p>;
  const sum = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className="flex items-center gap-4">
      <div className="h-32 w-32 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius={38} outerRadius={58} paddingAngle={2} stroke="none">
              {data.map((d) => <Cell key={d.key} fill={INTERACTION_COLOR[d.key]} />)}
            </Pie>
            <Tooltip contentStyle={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, color: "#0f172a" }} formatter={(v, n) => [fmtNumber(v), n]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-1.5 text-xs">
        {data.map((d) => (
          <div key={d.key} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: INTERACTION_COLOR[d.key] }} />
            <span className="text-slate-600">{d.label}</span>
            <span className="font-semibold text-slate-900">{fmtNumber(d.value)}</span>
            <span className="text-slate-600">({Math.round((d.value / sum) * 100)}%)</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SmartSummary({ post }) {
  const [insight, setInsight] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const generate = async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const r = await generatePostInsight(post.id, force);
      setInsight(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-accent/30 bg-accent/5 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-accent-light">
          <Sparkles size={15} /> Resumen inteligente
        </h3>
        <button
          onClick={() => generate(!!insight)}
          disabled={loading}
          className="no-print flex items-center gap-1.5 rounded-lg border border-accent/40 px-2.5 py-1 text-[11px] font-semibold text-accent-light hover:bg-accent/10 disabled:opacity-50"
        >
          {loading ? <Loader2 size={12} className="animate-spin" /> : insight ? <RefreshCw size={12} /> : <Sparkles size={12} />}
          {loading ? "Generando…" : insight ? "Regenerar" : "Generar con IA"}
        </button>
      </div>

      {error && <p className="text-xs text-quemada">⚠️ {error}</p>}

      {!insight && !loading && !error && (
        <p className="text-sm text-slate-600">Analiza el caption, la transcripción y las métricas reales de este post contra tu promedio de cuenta.</p>
      )}

      {insight && (
        <div className="space-y-3 text-sm">
          <div>
            <div className="mb-1 text-xs font-semibold text-sana">✓ Qué funcionó</div>
            <ul className="space-y-1">
              {insight.quefunciono.map((t, i) => <li key={i} className="flex gap-2 text-slate-700"><span className="text-sana">•</span>{t}</li>)}
            </ul>
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold text-quemada">✕ Qué no funcionó</div>
            <ul className="space-y-1">
              {insight.quenofunciono.map((t, i) => <li key={i} className="flex gap-2 text-slate-700"><span className="text-quemada">•</span>{t}</li>)}
            </ul>
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold text-sky-600">💡 Recomendaciones</div>
            <ul className="space-y-1">
              {insight.recomendaciones.map((t, i) => <li key={i} className="flex gap-2 text-slate-700"><span className="text-sky-600">•</span>{t}</li>)}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PostSummaryTab({ post, posts }) {
  const href = post.permalink && post.permalink !== "https://instagram.com" ? post.permalink : null;
  const erNote = post.erVsAvg === "arriba" ? "▲ Por encima de tu promedio" : post.erVsAvg === "abajo" ? "▼ Por debajo de tu promedio" : post.erVsAvg === "promedio" ? "▬ En tu promedio" : null;
  const erTone = post.erVsAvg === "arriba" ? "text-sana" : post.erVsAvg === "abajo" ? "text-quemada" : "text-slate-600";

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_1fr]">
      <div className="space-y-4">
        <div className="overflow-hidden rounded-xl border border-slate-200">
          {post.thumbnailUrl ? (
            <img src={post.thumbnailUrl} alt="" className="aspect-square w-full object-cover" />
          ) : (
            <div className="flex aspect-square w-full items-center justify-center bg-slate-100 text-slate-500">Sin miniatura</div>
          )}
          {href && (
            <a href={href} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 bg-white shadow-sm py-2 text-xs font-semibold text-accent-light hover:bg-slate-100">
              Ver en Instagram <ExternalLink size={12} />
            </a>
          )}
        </div>
        <PerformanceCard post={post} posts={posts} />
      </div>

      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatMini label="Alcance" value={fmtNumber(post.insights?.reach)} />
          <StatMini label="Engagement" value={post.engagementRate != null ? `${post.engagementRate}%` : "—"} note={erNote} noteTone={erTone} />
          <StatMini label="Interacciones" value={fmtNumber(post.insights?.total_interactions)} />
          <StatMini label="Me gusta" value={fmtNumber(post.insights?.likes ?? post.likeCount)} />
          <StatMini label="Guardados" value={fmtNumber(post.insights?.saved)} />
          <StatMini label="Compartidos" value={fmtNumber(post.insights?.shares)} />
        </div>

        <div>
          <h3 className="mb-2 text-sm font-bold text-slate-600">Interacciones</h3>
          <InteractionsDonut post={post} />
        </div>

        <SmartSummary post={post} />
      </div>
    </div>
  );
}
