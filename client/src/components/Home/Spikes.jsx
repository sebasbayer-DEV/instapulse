// Picos explicados en la gráfica de crecimiento: el servidor
// (server/analysis/spikes.js) detecta los días/posts que se salen de lo normal
// y su causa; aquí se arma una explicación corta con la vista previa del
// video (al pasar el mouse por su título), el punto marcado en la gráfica, el
// tooltip y la lista "Qué pasó en los picos".
import { useState } from "react";
import { Zap, TrendingDown, ExternalLink, Play } from "lucide-react";
import { tx, locale } from "../../lib/i18n.js";
import { postTitle, fmtInt, fmtK, fmtPct, thumbOf, views } from "../../lib/derived.js";

const signed = (n) => `${n >= 0 ? "+" : "−"}${fmtInt(Math.abs(n))}`;
const fmtDay = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "short" });
const times = (r) => (r >= 3 ? Math.round(r) : Number(r).toLocaleString(locale(), { maximumFractionDigits: 1 }));

/** Días que cubre un pico de seguidores (uno, o varios seguidos si fue una racha). */
export function spikeDays(sp) {
  const out = [];
  for (let d = sp.date; d <= (sp.dateEnd || sp.date); d = new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10)) out.push(d);
  return out;
}

/** Cuándo pasó: "6 sept" o "6–8 sept". */
export function spikeWhen(sp, byId) {
  if (sp.date) return sp.dateEnd && sp.dateEnd !== sp.date ? `${fmtDay(sp.date)} – ${fmtDay(sp.dateEnd)}` : fmtDay(sp.date);
  const p = byId[sp.postId];
  return p ? fmtDay(new Date(p.timestamp).toISOString().slice(0, 10)) : "";
}

/** Post que lo explica (para el enlace), o null. */
export function spikePost(sp, byId) {
  const id = sp.post?.postId || sp.postId;
  return (id && byId[id]) || null;
}

// Tarjeta de vista previa del video: aparece al pasar el mouse por el título
// (o al tocarlo en el celular). No saca de la app; el enlace a Instagram
// queda dentro de la tarjeta por si se quiere ver completo.
function VideoPeek({ post }) {
  const thumb = thumbOf(post);
  const title = (post.caption || post.transcript || "").split("\n")[0].replace(/\s+/g, " ").trim();
  const stat = (label, value) => (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-sm font-extrabold text-slate-900">{value}</p>
    </div>
  );
  return (
    <span className="absolute left-0 top-full z-40 block w-72 pt-2" onClick={(e) => e.stopPropagation()}>
      <span className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xl">
        {thumb ? (
          <img src={thumb} alt="" className="h-32 w-20 shrink-0 rounded-lg bg-slate-100 object-cover" />
        ) : (
          <span className="flex h-32 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400"><Play size={20} /></span>
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-3 text-xs font-semibold leading-snug text-slate-800">{title || postTitle(post)}</span>
          <span className="mt-0.5 text-[10px] text-slate-500">{new Date(post.timestamp).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" })}</span>
          <span className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
            {stat(tx("Alcance", "Reach"), fmtK(post.insights?.reach))}
            {views(post) > 0 && stat(tx("Vistas", "Views"), fmtK(views(post)))}
            {post.engagementRate != null && stat("Engagement", fmtPct(post.engagementRate, 1))}
            {post.insights?.shares != null && stat(tx("Compartidos", "Shares"), fmtK(post.insights.shares))}
          </span>
          {post.permalink && (
            <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-1 pt-2 text-[11px] font-bold text-accent hover:underline">
              {tx("Ver en Instagram", "View on Instagram")} <ExternalLink size={11} />
            </a>
          )}
        </span>
      </span>
    </span>
  );
}

export function VideoLink({ post, clickable = true }) {
  const [open, setOpen] = useState(false);
  const title = `«${postTitle(post, 48)}»`;
  if (!clickable) return <b className="text-slate-900">{title}</b>;
  return (
    <span className="relative inline-block" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="font-bold text-slate-900 underline decoration-ambar decoration-2 underline-offset-2 hover:text-ambar-dark"
      >
        {title}
      </button>
      {open && <VideoPeek post={post} />}
    </span>
  );
}

/** Explicación corta de un pico. `kind`: "followers" | "alcance" | "engagement". */
export function SpikeText({ sp, byId, kind, clickable = true }) {
  const post = spikePost(sp, byId);
  const link = post ? <VideoLink post={post} clickable={clickable} /> : null;

  if (kind === "followers") {
    const head = <b className="text-slate-900">{tx(`${signed(sp.net)} seguidores.`, `${signed(sp.net)} followers.`)}</b>;
    const ratio = sp.post?.reachRatio;
    switch (sp.cause) {
      case "post_disparado":
        return link ? (
          <>{head} {tx("Lo impulsó", "Driven by")} {link}{ratio ? tx(`, que llegó a ${times(ratio)} veces más gente de lo normal.`, `, which reached ${times(ratio)}x more people than usual.`) : "."}</>
        ) : head;
      case "mencion":
        return <>{head} {tx(`${sp.mentions.map((u) => `@${u}`).join(", ")} te mencionó.`, `${sp.mentions.map((u) => `@${u}`).join(", ")} mentioned you.`)}</>;
      case "post_ese_dia":
        return link ? <>{head} {tx("Coincide con", "Same day as")} {link}.</> : head;
      case "sin_post":
        return <>{head} {tx("Pudo ser Instagram limpiando cuentas inactivas.", "It may be Instagram removing inactive accounts.")}</>;
      default: // post_normal, sin_explicacion
        return <>{head} {tx("Ningún video tuyo lo explica: pudo ser una historia o una mención.", "None of your videos explains it: it may have been a story or a mention.")}</>;
    }
  }
  if (!link) return null;
  return kind === "engagement" ? (
    <>{link} {tx(`tuvo ${times(sp.ratio)} veces más interacción de lo normal.`, `got ${times(sp.ratio)}x more interaction than usual.`)}</>
  ) : (
    <>{link} {tx(`llegó a ${times(sp.ratio)} veces más gente de lo normal.`, `reached ${times(sp.ratio)}x more people than usual.`)}</>
  );
}

/** Punto de la gráfica: solo en los picos. */
export function SpikeDot({ cx, cy, payload }) {
  if (!payload?.spike || cx == null || cy == null) return null;
  const down = payload.spike.kind === "baja";
  const color = down ? "#DC2626" : "#E8A33D";
  return (
    <g>
      <circle cx={cx} cy={cy} r={11} fill={color} opacity={0.2} />
      <circle cx={cx} cy={cy} r={5.5} fill={color} stroke="#fff" strokeWidth={2} />
    </g>
  );
}

/** Tooltip: el valor del punto y, si es un pico, qué pasó. */
export function SpikeTooltip({ active, payload, label, fmt, name, byId, kind }) {
  if (!active || !payload?.length) return null;
  const pt = payload[0].payload;
  return (
    <div className="max-w-[260px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-slate-500">{label}</p>
      <p className="font-bold text-slate-900">{name}: {fmt(payload[0].value)}</p>
      {pt.spike && (
        <p className="mt-1.5 border-t border-slate-100 pt-1.5 leading-snug text-slate-700">
          <SpikeText sp={pt.spike} byId={byId} kind={kind} clickable={false} />
        </p>
      )}
    </div>
  );
}

/** Lista debajo de la gráfica con los picos del periodo. */
export function SpikeList({ spikes, byId, kind }) {
  if (!spikes?.length) return null;
  return (
    <div className="mt-3 rounded-xl bg-marfil px-3 py-2.5">
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">{tx("Qué pasó en los picos", "What happened at the spikes")}</p>
      <ul className="space-y-1.5">
        {spikes.map((sp) => {
          const down = sp.kind === "baja";
          const Icon = down ? TrendingDown : Zap;
          const when = spikeWhen(sp, byId);
          return (
            <li key={sp.date || sp.postId} className="flex gap-2 text-xs leading-snug text-slate-700">
              <Icon size={13} className={`mt-0.5 shrink-0 ${down ? "text-quemada" : "text-ambar-dark"}`} />
              <span>
                {when && <span className="font-semibold text-slate-500">{when} · </span>}
                <SpikeText sp={sp} byId={byId} kind={kind} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
