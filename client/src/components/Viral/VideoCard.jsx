// Tarjeta de un video viral en la grilla del radar.
import { useState } from "react";
import { Play, Zap, TrendingUp, Users, Copy, ExternalLink, Layers } from "lucide-react";
import { thumbUrl, fmtViews, LANG_FLAG, LANG_NAME } from "../../lib/viralApi.js";
import { tx } from "../../lib/i18n.js";

// El color del score de compatibilidad es la lectura mas rapida de la
// tarjeta: verde = grabalo, gris = ni lo mires.
function fitTone(fit) {
  if (fit == null) return "bg-slate-200 text-slate-600";
  if (fit >= 71) return "bg-sana/15 text-emerald-700 ring-1 ring-sana/40";
  if (fit >= 46) return "bg-alerta/15 text-amber-700 ring-1 ring-alerta/40";
  return "bg-slate-200 text-slate-500";
}

const PLATFORM_CHIP = {
  instagram: "bg-fuchsia-500/15 text-fuchsia-700",
  tiktok: "bg-slate-900/10 text-slate-800",
};

export default function VideoCard({ item, onOpen, onAdapt, adapting }) {
  const thumb = thumbUrl(item.thumbnailUrl);
  const apagado = item.yaVisto && !item.yaAdaptado;
  const [imgLoaded, setImgLoaded] = useState(false);

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:shadow-md ${
        item.yaAdaptado ? "border-sana/50 ring-1 ring-sana/20" : "border-slate-200"
      } ${apagado ? "opacity-60 hover:opacity-100" : ""}`}
    >
      {/* Miniatura */}
      <button onClick={onOpen} className="relative block aspect-[9/12] w-full overflow-hidden bg-gradient-to-br from-slate-200 to-slate-300 text-left">
        {/* Placeholder: siempre visible como fondo. Si la imagen carga, se ve arriba */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <Play size={32} className="mb-2 text-slate-400" />
          <span className="text-[11px] text-slate-500">{item.platform === "tiktok" ? "TikTok" : "Reels"}</span>
        </div>
        {thumb && (
          <img
            src={thumb}
            alt=""
            loading="lazy"
            className={`relative h-full w-full object-cover transition group-hover:scale-[1.03] ${imgLoaded ? "opacity-100" : "opacity-0"}`}
            onLoad={() => setImgLoaded(true)}
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        )}

        {/* Overlay superior: plataforma + idioma de origen */}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-2">
          <div className="flex flex-wrap gap-1">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide backdrop-blur ${PLATFORM_CHIP[item.platform] || "bg-white/80 text-slate-700"}`}>
              {item.platform === "tiktok" ? "TikTok" : "Reels"}
            </span>
            {/* Estado: ya lo adaptaste, o ya te lo mostré antes */}
            {item.yaAdaptado ? (
              <span
                title={tx(
                  "Ya generaste un guion con este video — está en tu biblioteca de Ideas.",
                  "You already generated a script from this video — it's in your Ideas library."
                )}
                className="rounded-full bg-sana px-2 py-0.5 text-[10px] font-extrabold uppercase text-white backdrop-blur"
              >
                ✓ {tx("Adaptado", "Adapted")}
              </span>
            ) : item.yaVisto ? (
              <span
                title={tx(
                  `Ya apareció en una búsqueda anterior${item.vecesVisto > 1 ? ` (${item.vecesVisto} veces)` : ""}`,
                  `Already showed up in a previous search${item.vecesVisto > 1 ? ` (${item.vecesVisto} times)` : ""}`
                )}
                className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-bold uppercase text-white backdrop-blur"
              >
                {tx("visto", "seen")}
              </span>
            ) : null}
          </div>
          {/* Bandera = idioma REAL del video si se detectó; si no, el de la
              consulta que lo encontró (que con hashtags globales miente). */}
          <span
            title={
              item.videoLang
                ? tx(
                    `Video en ${LANG_NAME[item.videoLang] || item.videoLang.toUpperCase()} · encontrado buscando en ${LANG_NAME[item.queryLang] || item.queryLang}`,
                    `Video in ${LANG_NAME[item.videoLang] || item.videoLang.toUpperCase()} · found searching in ${LANG_NAME[item.queryLang] || item.queryLang}`
                  )
                : tx(
                    `Encontrado buscando en ${LANG_NAME[item.queryLang] || item.queryLang}`,
                    `Found searching in ${LANG_NAME[item.queryLang] || item.queryLang}`
                  )
            }
            className="rounded-full bg-white/85 px-2 py-0.5 text-[11px] backdrop-blur"
          >
            {LANG_FLAG[item.videoLang || item.queryLang] || (item.videoLang || "").toUpperCase() || "🌐"}
          </span>
        </div>

        {/* Overlay inferior: vistas + amplificación */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2.5 pt-8">
          <div className="flex items-end justify-between gap-2 text-white">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-extrabold leading-none">{fmtViews(item.views)}</span>
                {/* No llegó al millón: se muestra igual porque un ratio alto
                    vale, pero se avisa para que no se confunda con un viral. */}
                {item.bajoUmbral && (
                  <span
                    title={tx(
                      "Menos de 1M de reproducciones: no llega a la vara de viral, pero su amplificación lo hace interesante.",
                      "Under 1M plays: doesn't reach the viral bar, but its amplification makes it interesting."
                    )}
                    className="rounded-full bg-alerta px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-slate-900"
                  >
                    &lt;1M
                  </span>
                )}
              </div>
              <div className="text-[10px] uppercase tracking-wide opacity-80">{tx("reproducciones", "plays")}</div>
            </div>
            {item.ratio != null && (
              <div className="text-right">
                <div className="text-sm font-bold leading-none">{item.ratio}x</div>
                <div className="text-[10px] opacity-80">{tx("su audiencia", "their audience")}</div>
              </div>
            )}
          </div>
        </div>
      </button>

      {/* Cuerpo */}
      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <div className="flex items-center gap-2">
          <span className={`rounded-lg px-2 py-1 text-sm font-extrabold ${fitTone(item.fitScore)}`}>
            {item.fitScore ?? "—"}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Sebas Fit</div>
            <div className="truncate text-xs text-slate-600" title={item.fitWhy || ""}>
              {item.fitWhy || tx("Sin evaluar", "Not evaluated")}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
          <span className="flex items-center gap-1" title={tx("Score de viralidad relativa", "Relative virality score")}>
            <Zap size={12} className="text-accent-light" /> {item.viralScore}
          </span>
          {item.velocity != null && (
            <span className="flex items-center gap-1" title={tx("Reproducciones por día desde que se publicó", "Plays per day since it was posted")}>
              <TrendingUp size={12} /> {fmtViews(item.velocity)}/{tx("día", "day")}
            </span>
          )}
          {item.authorFollowers != null && (
            <span className="flex items-center gap-1" title={tx("Seguidores del autor", "Author's followers")}>
              <Users size={12} /> {fmtViews(item.authorFollowers)}
            </span>
          )}
          {item.variantes > 1 && (
            <span className="flex items-center gap-1 text-amber-600" title={tx("Otras cuentas replicaron el mismo audio/formato", "Other accounts replicated the same audio/format")}>
              <Copy size={12} /> {tx(`${item.variantes} versiones`, `${item.variantes} versions`)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1">
          {item.tema && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {item.tema}
            </span>
          )}
          {/* De qué término salió: sólo importa cuando se buscó más de uno */}
          {item.sourceTerm && (
            <span
              title={tx(`Encontrado buscando “${item.sourceTerm}”`, `Found searching “${item.sourceTerm}”`)}
              className="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent"
            >
              {item.sourceTerm}
            </span>
          )}
        </div>

        <p className="line-clamp-2 text-xs leading-snug text-slate-500">
          {item.caption?.replace(/\s+/g, " ").trim() || tx("Sin caption.", "No caption.")}
        </p>

        <div className="mt-auto flex items-center gap-2 pt-1">
          <button
            onClick={onAdapt}
            disabled={adapting}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white transition hover:bg-accent-dark disabled:opacity-60"
          >
            <Layers size={13} />
            {adapting ? tx("Adaptando…", "Adapting…") : tx("Adaptar", "Adapt")}
          </button>
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            title={tx("Ver el original", "View the original")}
            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
          >
            <ExternalLink size={14} />
          </a>
        </div>
      </div>
    </article>
  );
}
