// Picos explicados en la gráfica de crecimiento: el servidor
// (server/analysis/spikes.js) detecta los días/posts que se salen de lo normal
// y su causa; aquí se arman el texto, el punto marcado en la gráfica, el
// tooltip y la lista "Qué pasó en los picos".
import { Zap, TrendingDown } from "lucide-react";
import { tx, locale } from "../../lib/i18n.js";
import { postTitle, fmtInt } from "../../lib/derived.js";

const DRIVER = () => ({
  compartidos: tx("los compartidos", "shares"),
  guardados: tx("los guardados", "saves"),
  comentarios: tx("los comentarios", "comments"),
  retencion: tx("la retención", "retention"),
});

const signed = (n) => `${n >= 0 ? "+" : "−"}${fmtInt(Math.abs(n))}`;
const fmtDay = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "short" });

function postBits(sp, byId) {
  const p = byId[sp.postId];
  const title = p ? `«${postTitle(p)}»` : tx("una publicación", "a post");
  const d = DRIVER();
  const drivers = (sp.drivers || []).map((x) => `${d[x.key] || x.key} (${x.ratio}x ${tx("lo normal", "normal")})`);
  const why = drivers.length ? tx(`, empujado por ${drivers.join(" y ")}`, `, driven by ${drivers.join(" and ")}`) : "";
  const meta = [sp.topic && tx(`Tema: ${sp.topic}`, `Topic: ${sp.topic}`), sp.hook && `Hook: ${sp.hook}`].filter(Boolean).join(" · ");
  return { title, why, meta };
}

/** Explicación en una o dos frases de un pico. `kind`: "followers" | "alcance" | "engagement". */
export function spikeText(sp, byId, kind) {
  if (kind === "followers") {
    const head = tx(`${signed(sp.net)} seguidores (lo normal: ${signed(sp.baseline)} al día).`, `${signed(sp.net)} followers (normal: ${signed(sp.baseline)} a day).`);
    const b = sp.post ? postBits(sp.post, byId) : null;
    const body = {
      post_disparado: b && tx(
        `Esos días se disparó ${b.title}: ${sp.post.reachRatio}x tu alcance normal${b.why}.`,
        `Around then ${b.title} took off: ${sp.post.reachRatio}x your normal reach${b.why}.`
      ),
      mencion: tx(
        `${sp.mentions.map((u) => `@${u}`).join(", ")} te mencionó esos días: probablemente de ahí vino la gente.`,
        `${sp.mentions.map((u) => `@${u}`).join(", ")} mentioned you around then: that's likely where people came from.`
      ),
      post_normal: b && tx(
        `Publicaste ${b.title}, pero su alcance fue normal: el pico pudo venir de una historia, una mención o un post viejo que se reactivó.`,
        `You posted ${b.title}, but its reach was normal: the spike may have come from a story, a mention or an old post picking up again.`
      ),
      sin_explicacion: tx(
        "No publicaste esos días: pudo ser una historia, una mención o un post viejo que se reactivó.",
        "You didn't post around then: it may have been a story, a mention or an old post picking up again."
      ),
      post_ese_dia: b && tx(
        `Coincide con ${b.title}: revisa si se salía de lo que tu audiencia espera de ti.`,
        `It coincides with ${b.title}: check whether it strayed from what your audience expects from you.`
      ),
      sin_post: tx(
        "No publicaste ese día: puede ser una limpieza de cuentas inactivas de Instagram o algo que pasó en historias.",
        "You didn't post that day: it may be Instagram removing inactive accounts or something that happened in stories."
      ),
    }[sp.cause];
    const meta = sp.cause === "post_disparado" && b?.meta ? ` ${b.meta}.` : "";
    return `${head} ${body || ""}${meta}`.trim();
  }
  const b = postBits(sp, byId);
  const what = kind === "engagement"
    ? tx(`${sp.ratio}x tu engagement normal`, `${sp.ratio}x your normal engagement`)
    : tx(`${sp.ratio}x tu alcance normal`, `${sp.ratio}x your normal reach`);
  return `${tx(`${b.title} se disparó: ${what}${b.why}.`, `${b.title} took off: ${what}${b.why}.`)}${b.meta ? ` ${b.meta}.` : ""}`;
}

/** Punto de la gráfica: solo se dibuja en los picos. */
export function SpikeDot({ cx, cy, payload }) {
  if (!payload?.spike || cx == null || cy == null) return null;
  const down = payload.spike.kind === "baja";
  return (
    <g>
      <circle cx={cx} cy={cy} r={9} fill={down ? "#DC2626" : "#E8A33D"} opacity={0.2} />
      <circle cx={cx} cy={cy} r={5} fill={down ? "#DC2626" : "#E8A33D"} stroke="#fff" strokeWidth={2} />
    </g>
  );
}

/** Tooltip: el valor del punto y, si es un pico, qué pasó. */
export function SpikeTooltip({ active, payload, label, fmt, name, byId, kind }) {
  if (!active || !payload?.length) return null;
  const pt = payload[0].payload;
  return (
    <div className="max-w-[280px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-slate-500">{label}</p>
      <p className="font-bold text-slate-900">{name}: {fmt(payload[0].value)}</p>
      {pt.spike && (
        <p className="mt-1.5 border-t border-slate-100 pt-1.5 leading-snug text-slate-700">
          <span className="font-extrabold text-ambar-dark">{tx("¿Qué pasó? ", "What happened? ")}</span>
          {spikeText(pt.spike, byId, kind)}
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
          const when = sp.date ? fmtDay(sp.date) : byId[sp.postId] ? fmtDay(new Date(byId[sp.postId].timestamp).toISOString().slice(0, 10)) : "";
          return (
            <li key={sp.date || sp.postId} className="flex gap-2 text-xs leading-snug text-slate-700">
              <Icon size={13} className={`mt-0.5 shrink-0 ${down ? "text-quemada" : "text-ambar-dark"}`} />
              <span>
                {when && <b className="text-slate-900">{when}: </b>}
                {spikeText(sp, byId, kind)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
