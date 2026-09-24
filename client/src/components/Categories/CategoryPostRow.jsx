// Fila compacta de una publicacion dentro del panel de detalle de categoria
// (lista "Mejores publicaciones" y pestana "Publicaciones").
import { fmtNumber } from "../../lib/categoryStats.js";
import { tx, locale } from "../../lib/i18n.js";

function tipoLabel(post) {
  if (post.mediaProductType === "REELS") return "Reel";
  if (post.mediaProductType === "STORY") return tx("Historia", "Story");
  return "Post";
}

export default function CategoryPostRow({ post }) {
  const date = post.timestamp
    ? new Date(post.timestamp).toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "2-digit" })
    : "";
  const reach = post.insights?.reach;
  const interactions = post.insights?.total_interactions;
  const href = post.permalink && post.permalink !== "https://instagram.com" ? post.permalink : null;

  const Wrapper = href ? "a" : "div";
  const wrapperProps = href ? { href, target: "_blank", rel: "noreferrer" } : {};

  return (
    <Wrapper
      {...wrapperProps}
      className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-slate-50 print-card"
    >
      {post.thumbnailUrl ? (
        <img
          src={post.thumbnailUrl}
          alt=""
          className="h-11 w-11 shrink-0 rounded-lg object-cover"
          onError={(e) => (e.currentTarget.style.display = "none")}
        />
      ) : (
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] text-slate-500">
          {tipoLabel(post)}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="text-xs text-slate-500">
          {tipoLabel(post)} · {date}
        </div>
        {post.caption && <div className="truncate text-sm text-slate-700">{post.caption}</div>}
      </div>
      <div className="flex shrink-0 gap-4 text-right">
        <div>
          <div className="text-sm font-semibold text-slate-900">{fmtNumber(reach)}</div>
          <div className="text-[10px] text-slate-500">{tx("Alcance", "Reach")}</div>
        </div>
        <div>
          <div className="text-sm font-semibold text-slate-900">{fmtNumber(interactions)}</div>
          <div className="text-[10px] text-slate-500">{tx("Interacc.", "Interact.")}</div>
        </div>
        <div>
          <div className="text-sm font-semibold text-sky-600">{post.engagementRate != null ? `${post.engagementRate}%` : "-"}</div>
          <div className="text-[10px] text-slate-500">ER</div>
        </div>
      </div>
    </Wrapper>
  );
}
