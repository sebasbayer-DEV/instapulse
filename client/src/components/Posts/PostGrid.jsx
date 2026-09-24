// Grilla de posts codificados por color. Al pasar el cursor o tocar,
// se explica por que ese post esta en ese color con sus metricas reales.
import { useState } from "react";
import { tx, locale } from "../../lib/i18n.js";

export const COLOR_STYLES = {
  verde: { ring: "ring-sana", bg: "bg-sana/10", dot: "bg-sana", get label() { return tx("Ayuda", "Helps"); } },
  amarillo: { ring: "ring-alerta", bg: "bg-alerta/10", dot: "bg-alerta", get label() { return tx("Neutro", "Neutral"); } },
  rojo: { ring: "ring-quemada", bg: "bg-quemada/10", dot: "bg-quemada", get label() { return tx("Quema", "Hurts"); } },
  gris: { ring: "ring-slate-600", bg: "bg-slate-100", dot: "bg-slate-500", get label() { return tx("Sin datos", "No data"); } },
};

function fmt(n) {
  return typeof n === "number" ? n.toLocaleString(locale()) : "-";
}

// Flecha del ER del post vs. el promedio de la cuenta.
const ER_ARROW = {
  arriba: { icon: "▲", color: "text-sana" },
  abajo: { icon: "▼", color: "text-quemada" },
  promedio: { icon: "▬", color: "text-slate-600" },
};

function PostCard({ post, onSelect }) {
  const [open, setOpen] = useState(false);
  const s = COLOR_STYLES[post.color] || COLOR_STYLES.gris;
  const ins = post.insights || {};
  const date = new Date(post.timestamp).toLocaleDateString(locale(), { day: "2-digit", month: "short" });

  return (
    <div
      className={`relative rounded-xl ring-1 ${s.ring} ${s.bg} p-3 transition hover:scale-[1.02] cursor-pointer print-card`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={() => setOpen((v) => !v)}
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${s.dot}`} />
          {post.mediaProductType === "REELS" ? "Reel" : post.mediaProductType === "STORY" ? tx("Historia", "Story") : "Post"}
        </span>
        <span className="text-xs text-slate-600">{date}</span>
      </div>

      <div className="mt-2 flex items-end justify-between">
        <div>
          <div className="text-2xl font-bold text-slate-900">{fmt(ins.reach)}</div>
          <div className="text-xs text-slate-600">{tx("alcance", "reach")}</div>
        </div>
        {post.engagementRate != null && (
          <div className="text-right">
            <div className={`text-sm font-bold ${ER_ARROW[post.erVsAvg]?.color || "text-slate-600"}`}>
              {post.engagementRate}% {ER_ARROW[post.erVsAvg]?.icon || ""}
            </div>
            <div className="text-[10px] text-slate-500">ER</div>
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
        <span>❤️ {fmt(ins.likes ?? post.likeCount)}</span>
        <span>💬 {fmt(ins.comments ?? post.commentsCount)}</span>
        <span>🔖 {fmt(ins.saved)}</span>
        <span>🔁 {fmt(ins.shares)}</span>
      </div>

      {/* Explicacion (hover/tap) */}
      {open && (
        <div className="absolute inset-x-0 bottom-0 z-10 rounded-b-xl bg-white/98 p-3 text-xs leading-snug text-slate-700 shadow-lg ring-1 ring-slate-200">
          <p className="font-semibold text-slate-900">{s.label}</p>
          <p className="mt-1">{post.reason}</p>
          <div className="mt-1.5 flex items-center gap-3">
            {onSelect && (
              <button onClick={(e) => { e.stopPropagation(); onSelect(post); }} className="text-accent-light underline">
                {tx("Ver detalle", "View details")}
              </button>
            )}
            {post.permalink && post.permalink !== "https://instagram.com" && (
              <a href={post.permalink} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-accent-light underline">
                {tx("Ver en Instagram ↗", "View on Instagram ↗")}
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PostGrid({ posts, onSelect }) {
  const counts = posts.reduce((acc, p) => ((acc[p.color] = (acc[p.color] || 0) + 1), acc), {});
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-3 text-sm">
        <Legend color="verde" label={tx(`${counts.verde || 0} ayudan`, `${counts.verde || 0} help`)} />
        <Legend color="amarillo" label={tx(`${counts.amarillo || 0} neutros`, `${counts.amarillo || 0} neutral`)} />
        <Legend color="rojo" label={tx(`${counts.rojo || 0} queman`, `${counts.rojo || 0} hurt`)} />
        {counts.gris ? <Legend color="gris" label={tx(`${counts.gris} sin datos`, `${counts.gris} no data`)} /> : null}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} onSelect={onSelect} />
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500 no-print">{tx("Pasa el cursor o toca un post para ver por que tiene ese color.", "Hover or tap a post to see why it has that color.")}</p>
    </div>
  );
}

function Legend({ color, label }) {
  const s = COLOR_STYLES[color];
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded-full ${s.dot}`} />
      <span className="text-slate-600">{label}</span>
    </span>
  );
}
