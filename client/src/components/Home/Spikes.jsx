// Picos explicados en la gráfica de crecimiento: el servidor
// (server/analysis/spikes.js) detecta los días/posts que se salen de lo normal
// y su causa; aquí se arma una explicación corta con el enlace al video, el
// punto marcado en la gráfica (clic = abre el video), el tooltip y la lista
// "Qué pasó en los picos".
import { Zap, TrendingDown, ExternalLink } from "lucide-react";
import { tx, locale } from "../../lib/i18n.js";
import { postTitle, fmtInt } from "../../lib/derived.js";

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

function VideoLink({ post, clickable = true }) {
  const title = `«${postTitle(post, 48)}»`;
  if (!clickable || !post.permalink) return <b className="text-slate-900">{title}</b>;
  return (
    <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="inline-flex items-baseline gap-0.5 font-bold text-accent underline decoration-accent/30 underline-offset-2 hover:decoration-accent">
      {title}
      <ExternalLink size={11} className="self-center" />
    </a>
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

/** Punto de la gráfica: solo en los picos; con clic abre el video que lo explica. */
export function SpikeDot({ cx, cy, payload }) {
  if (!payload?.spike || cx == null || cy == null) return null;
  const down = payload.spike.kind === "baja";
  const color = down ? "#DC2626" : "#E8A33D";
  const open = payload.link ? () => window.open(payload.link, "_blank", "noopener") : undefined;
  return (
    <g onClick={open} style={{ cursor: open ? "pointer" : "default" }}>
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
          {pt.link && <span className="mt-1 block text-[10px] font-semibold text-ambar-dark">{tx("Toca el punto para ver el video", "Tap the dot to watch the video")}</span>}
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
