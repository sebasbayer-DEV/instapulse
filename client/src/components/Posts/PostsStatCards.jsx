// Fila de stat cards de Publicaciones (mismo patron visual que CategoryStatCards).
// Los deltas son tendencia real (mitad de posts mas reciente vs. mas antigua,
// no hay un "periodo anterior" real que comparar) via trendOf/mean/byDate.
import { Image, Eye, Heart, Gauge, Bookmark, Send } from "lucide-react";
import { trendOf, mean, byDate, fmtCompactNumber } from "../../lib/categoryStats.js";
import { tx } from "../../lib/i18n.js";

function StatCard({ label, value, sub, subTone = "text-slate-500", icon: Icon, iconTone }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white shadow-sm p-4 print-card">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">{label}</div>
        <div className="mt-1 truncate text-2xl font-extrabold text-slate-900">{value}</div>
        {sub && <div className={`mt-1 truncate text-xs font-semibold ${subTone}`}>{sub}</div>}
      </div>
      {Icon && (
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${iconTone}`}>
          <Icon size={20} />
        </span>
      )}
    </div>
  );
}

function sumAndTrend(posts, getVal) {
  const withVal = posts.filter((p) => typeof getVal(p) === "number");
  const total = withVal.reduce((s, p) => s + getVal(p), 0);
  const trendPct = trendOf(byDate(withVal), getVal, { useMedian: true });
  return { total, trendPct };
}

function TrendSub({ trendPct, suffix = tx("reciente", "recent") }) {
  if (trendPct == null) return null;
  const positive = trendPct >= 0;
  return (
    <span className={positive ? "text-sana" : "text-quemada"}>
      {positive ? "▲" : "▼"} {positive ? "+" : ""}{trendPct}% {suffix}
    </span>
  );
}

export default function PostsStatCards({ posts }) {
  const reels = posts.filter((p) => p.mediaProductType === "REELS").length;
  const feedPosts = posts.filter((p) => p.mediaProductType === "FEED").length;
  const historias = posts.filter((p) => p.mediaProductType === "STORY").length;

  const reach = sumAndTrend(posts, (p) => p.insights?.reach);
  const interactions = sumAndTrend(
    posts,
    (p) => p.insights?.total_interactions ?? (p.insights?.likes ?? p.likeCount ?? 0) + (p.insights?.comments ?? p.commentsCount ?? 0) + (p.insights?.saved || 0) + (p.insights?.shares || 0)
  );
  const saved = sumAndTrend(posts, (p) => p.insights?.saved);
  const shares = sumAndTrend(posts, (p) => p.insights?.shares);

  const withER = byDate(posts.filter((p) => p.engagementRate != null));
  const avgER = mean(withER.map((p) => p.engagementRate));
  const erTrendPp = (() => {
    if (withER.length < 4) return null;
    const mid = Math.floor(withER.length / 2);
    const older = mean(withER.slice(0, mid).map((p) => p.engagementRate));
    const newer = mean(withER.slice(mid).map((p) => p.engagementRate));
    return Number((newer - older).toFixed(2));
  })();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <StatCard
        label={tx("Publicaciones", "Posts")}
        value={posts.length}
        sub={tx(`${reels} Reels · ${feedPosts} Posts · ${historias} Historias`, `${reels} Reels · ${feedPosts} Posts · ${historias} Stories`)}
        icon={Image}
        iconTone="bg-accent/15 text-accent-light"
      />
      <StatCard
        label={tx("Alcance total", "Total reach")}
        value={fmtCompactNumber(reach.total)}
        sub={<TrendSub trendPct={reach.trendPct} />}
        icon={Eye}
        iconTone="bg-sky-500/15 text-sky-600"
      />
      <StatCard
        label={tx("Interacciones", "Interactions")}
        value={fmtCompactNumber(interactions.total)}
        sub={<TrendSub trendPct={interactions.trendPct} />}
        icon={Heart}
        iconTone="bg-rose-500/15 text-rose-600"
      />
      <StatCard
        label={tx("Tasa de engagement", "Engagement rate")}
        value={withER.length ? `${avgER.toFixed(1)}%` : "-"}
        sub={erTrendPp != null ? <span className={erTrendPp >= 0 ? "text-sana" : "text-quemada"}>{erTrendPp >= 0 ? "▲ +" : "▼ "}{erTrendPp}pp {tx("reciente", "recent")}</span> : null}
        icon={Gauge}
        iconTone="bg-sana/15 text-sana"
      />
      <StatCard
        label={tx("Guardados", "Saves")}
        value={fmtCompactNumber(saved.total)}
        sub={<TrendSub trendPct={saved.trendPct} />}
        icon={Bookmark}
        iconTone="bg-fuchsia-500/15 text-fuchsia-600"
      />
      <StatCard
        label={tx("Veces compartido", "Shares")}
        value={fmtCompactNumber(shares.total)}
        sub={<TrendSub trendPct={shares.trendPct} />}
        icon={Send}
        iconTone="bg-indigo-500/15 text-indigo-600"
      />
    </div>
  );
}
