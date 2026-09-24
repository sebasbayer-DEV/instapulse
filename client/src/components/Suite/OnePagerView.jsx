// Documento OnePager: resumen ejecutivo en una página, denso tipo infografía.
// A diferencia de ReportView (multi-página, secciones largas), acá todo se
// calcula a partir del snapshot para mostrar: alcance total (propio+pauta,
// las dos únicas cosas que son "alcance" de verdad y por eso se pueden sumar),
// resultados por creador, top de contenidos y pauta digital si aplica.
//
// Honestidad de métricas: Instagram/TikTok NO exponen alcance de posts
// ajenos — los creadores externos se miden por likes/comentarios/views, no
// por alcance, así que nunca se mezclan esos números con el alcance real
// (propio + campañas pagas) en un mismo total.
import DocShell from "./DocShell.jsx";
import { fmtNum } from "../../lib/money.js";
import { tx, locale } from "../../lib/i18n.js";
import { InstagramMark, TikTokMark, FacebookMark, MetaAdsMark } from "./wizard/icons.jsx";
import { Heart, MessageCircle, ThumbsUp, Share2, Bookmark, Trophy, Sparkles, TrendingUp, Users, Target, Leaf, Megaphone } from "lucide-react";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(locale() === "es" ? "es-CO" : locale(), { day: "2-digit", month: "short", year: "numeric" }) : "-");
const INSIGHT_ICONS = [Sparkles, TrendingUp, Users, Trophy];

// Portada del video con mejor performance del creador si hay una disponible
// (más reconocible para el cliente que una inicial genérica); si no hay
// thumbnail (posts sin miniatura), cae a la inicial de siempre.
function CreatorAvatar({ name, color, imageUrl }) {
  if (imageUrl) {
    return <img src={imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />;
  }
  const initial = (name || "?").replace(/^@/, "").charAt(0).toUpperCase();
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white" style={{ background: color }}>
      {initial}
    </div>
  );
}

// Apilado (ícono arriba, número+label abajo, todo centrado) a propósito:
// con el ícono al lado del número, un valor largo ("12.450") lo empujaba
// fuera de su columna en el grid de 4 — apilado, el ícono queda fijo pase
// lo que pase con el ancho del número.
function Stat({ icon: Icon, value, label, tone }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tone}`}>
        <Icon size={11} />
      </span>
      <div className="min-w-0">
        <div className="truncate text-xs font-extrabold leading-none text-slate-900 dark:text-slate-100">{value}</div>
        <div className="mt-0.5 truncate text-[8px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      </div>
    </div>
  );
}

const PLATFORM_MARK = { facebook: FacebookMark, instagram: InstagramMark, tiktok: TikTokMark, other: MetaAdsMark };

export default function OnePagerView({ report }) {
  const color = report.branding?.color || "#202124";
  const own = report.sources?.own || [];
  const external = report.sources?.external || [];
  const campaigns = report.sources?.campaigns || [];
  const agg = report.aggregates || {};

  // ---- Alcance: solo se suma lo que realmente ES alcance (propio + pauta) ----
  // Sigue siendo la base de las 2 cajitas de desglose (orgánico/pauta).
  const ownReach = agg.totalReach || 0;
  const campaignsReach = campaigns.reduce((s, c) => s + (Number(c.reach) || 0), 0);
  const totalReach = ownReach + campaignsReach;
  const ownPct = totalReach > 0 ? Math.round((ownReach / totalReach) * 100) : 0;
  const campaignsPct = totalReach > 0 ? 100 - ownPct : 0;

  // ---- Exposición de creadores externos: likes/comentarios NO son "alcance"
  // (son sus métricas públicas, no comparables 1:1 con reach) — pero VIEWS sí
  // es una métrica pública real y comparable en cualquier red, a diferencia
  // del alcance (que solo el dueño de la cuenta puede ver). Por eso Views SÍ
  // suma propio + externo + pauta, mientras que Alcance solo suma propio+pauta.
  const externalLikes = external.reduce((s, p) => s + (p.metrics?.likes || 0), 0);
  const externalViews = external.reduce((s, p) => s + (p.metrics?.views || 0), 0);

  // ---- Views: métrica del número grande del hero (más "vendedora" para el
  // cliente, y la única que se puede sumar entre TODAS las fuentes). Si no
  // hay views en ningún lado (solo posts estáticos, sin video), se cae de
  // vuelta a Alcance para no mostrar un "0 Views" vacío en el hero.
  const ownViews = own.reduce((s, p) => s + (p.metrics?.views || 0), 0);
  const campaignsViews = campaigns.reduce((s, c) => s + (Number(c.views) || 0), 0);
  const totalViews = ownViews + externalViews + campaignsViews;
  const heroUsesViews = totalViews > 0;
  const heroValue = heroUsesViews ? totalViews : totalReach;
  const heroLabel = heroUsesViews ? "Views" : tx("Alcance", "Reach");
  // El sufijo refleja EXACTAMENTE qué fuentes entraron en heroValue. En modo
  // Views, propio y externo se agrupan bajo "orgánico" (ninguno de los dos es
  // pauta paga) para que coincida con el desglose de las cajitas de abajo. En
  // modo Alcance, externo no entra (no es medible como alcance real).
  const heroSourcesUsed = heroUsesViews
    ? [(own.length || external.length) && tx("orgánico", "organic"), campaigns.length && tx("pauta", "paid")].filter(Boolean)
    : [own.length && tx("propio", "own"), campaigns.length && tx("pauta", "paid")].filter(Boolean);
  const heroSuffix = heroSourcesUsed.length > 1 ? ` (${heroSourcesUsed.join(" + ")})` : "";

  // ---- Desglose orgánico/pauta de las 2 cajitas bajo el hero: debe usar la
  // MISMA métrica que el hero (Views si el hero está en modo Views, Alcance
  // si no) — mostrar "Alcance" ahí cuando el hero ya dice "Views" es
  // inconsistente y confunde al cliente. En modo Views, "orgánico" incluye
  // propio + externo (nada de eso es pauta paga) para que las dos cajitas
  // sumen exactamente el total del hero — en modo Alcance no se suma externo
  // (no es medible como alcance real), por eso ahí sigue siendo solo propio.
  const breakdownLabel = heroUsesViews ? "Views" : tx("Alcance", "Reach");
  const ownBreakdown = heroUsesViews ? ownViews + externalViews : ownReach;
  const campaignsBreakdown = heroUsesViews ? campaignsViews : campaignsReach;
  const breakdownTotal = ownBreakdown + campaignsBreakdown;
  const ownBreakdownPct = breakdownTotal > 0 ? Math.round((ownBreakdown / breakdownTotal) * 100) : 0;
  const campaignsBreakdownPct = breakdownTotal > 0 ? 100 - ownBreakdownPct : 0;

  // ---- Redes presentes en este informe (dinámico, no una lista fija) ----
  const networks = new Set();
  if (own.length) networks.add("instagram");
  external.forEach((p) => networks.add(p.network || "instagram"));
  campaigns.forEach((c) => networks.add(c.platform === "facebook" ? "facebook" : c.platform === "tiktok" ? "tiktok" : "instagram"));

  // ---- Resultados por creador: tu cuenta + cada creador externo ----
  const creators = [];
  if (own.length) {
    const sortedOwn = [...own].sort((a, b) => (b.metrics?.reach || 0) - (a.metrics?.reach || 0));
    creators.push({
      key: "own",
      name: report.accountSnapshot?.username ? `@${report.accountSnapshot.username}` : tx("Tu cuenta", "Your account"),
      count: own.length,
      headline: { label: tx("Alcance", "Reach"), value: fmtNum(ownReach) },
      pct: campaigns.length > 0 ? tx(`${ownPct}% del alcance propio+pauta`, `${ownPct}% of own+paid reach`) : null,
      avatarUrl: sortedOwn[0]?.thumbnailUrl || null,
      posts: sortedOwn.slice(0, 3).map((p) => p.caption?.slice(0, 60) || p.format),
      reactions: own.reduce((s, p) => s + (p.metrics?.likes || 0), 0),
      comments: own.reduce((s, p) => s + (p.metrics?.comments || 0), 0),
      shares: own.reduce((s, p) => s + (p.metrics?.shares || 0), 0),
      saved: own.reduce((s, p) => s + (p.metrics?.saved || 0), 0),
    });
  }
  (agg.externalByCreator || []).forEach((c) => {
    // Views es el número que más le importa al cliente en un creador externo
    // (video). Si el creador solo tiene contenido sin views (fotos/posts
    // estáticos), cae a Likes en vez de mostrar "0 Views".
    const hasViews = c.views > 0;
    const creatorPosts = external.filter((p) => (p.accountName || "externo") === c.creator);
    const bestPost = [...creatorPosts].sort((a, b) => (b.metrics?.views || 0) - (a.metrics?.views || 0))[0];
    creators.push({
      key: c.creator,
      name: `@${c.creator}`,
      count: c.count,
      headline: hasViews ? { label: "Views", value: fmtNum(c.views) } : { label: "Likes", value: fmtNum(c.likes) },
      pct: externalLikes > 0 ? tx(`${Math.round((c.likes / externalLikes) * 100)}% de los likes externos`, `${Math.round((c.likes / externalLikes) * 100)}% of external likes`) : null,
      avatarUrl: bestPost?.thumbnailUrl || null,
      posts: creatorPosts.slice(0, 3).map((p) => p.caption?.slice(0, 60) || p.type),
      reactions: c.likes,
      comments: c.comments,
      shares: c.shares || 0,
      saved: c.saved || 0,
    });
  });
  creators.sort((a, b) => (b.key === "own" ? 1 : 0) - (a.key === "own" ? 1 : 0)); // tu cuenta primero

  // ---- Top 5 contenidos: TODOS los creadores compiten entre sí por Views —
  // es la métrica que de verdad le importa al cliente y, a diferencia del
  // alcance, sí es pública y comparable entre contenido propio y externo.
  // El ER se conserva como dato secundario (más chico), no define el orden.
  // Contenido sin views reales (posts estáticos, sin video) queda afuera del
  // ranking en vez de mostrar un "0 views" inventado.
  const ownUsername = report.accountSnapshot?.username ? `@${report.accountSnapshot.username}` : tx("Tu cuenta", "Your account");
  const rankable = [
    ...own.map((p) => ({
      id: p.id,
      thumbnailUrl: p.thumbnailUrl,
      caption: p.caption?.slice(0, 60) || p.format,
      creator: ownUsername,
      views: p.metrics?.views || 0,
      er: p.metrics?.engagementRate,
    })),
    ...external.map((p) => ({
      id: p.id,
      thumbnailUrl: p.thumbnailUrl,
      caption: p.caption?.slice(0, 60) || p.type,
      creator: `@${p.accountName}`,
      views: p.metrics?.views || 0,
      er: p.metrics?.erEstimated,
    })),
  ].filter((p) => p.views > 0);
  const topContent = [...rankable].sort((a, b) => b.views - a.views).slice(0, 5);

  const insights = (report.narrative?.summary || []).slice(0, 4);
  const conclusions = report.narrative?.conclusions || [];
  const closingLine = tx(
    `El contenido analizado ${campaigns.length ? "combinó alcance orgánico y pauta digital para alcanzar" : "alcanzó"} un total de ${fmtNum(totalReach)} personas.`,
    `The analyzed content ${campaigns.length ? "combined organic reach and paid media to reach" : "reached"} a total of ${fmtNum(totalReach)} people.`,
  );

  return (
    <DocShell branding={report.branding} hideWatermark={report.hideWatermark} fontFamily={report.fontFamily} theme={report.theme}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {report.clientLogoDataUrl ? (
            <img src={report.clientLogoDataUrl} alt="" className="h-10 w-auto max-w-[140px] object-contain" />
          ) : own.length > 0 && report.branding?.logoDataUrl ? (
            // El logo de la agencia (vos) solo se muestra si hay contenido
            // PROPIO en el informe — si es 100% de creadores externos, no es
            // tu contenido y no correspondería tu marca acá.
            <img src={report.branding.logoDataUrl} alt="" className="h-10 w-10 rounded-lg object-contain" />
          ) : null}
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">{tx("Resultados campaña digital", "Digital campaign results")}</div>
            <h1 className="text-xl font-extrabold leading-tight text-slate-900 dark:text-slate-100">{report.name}</h1>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {[...networks].map((n) => {
            const Mark = PLATFORM_MARK[n] || InstagramMark;
            return <Mark key={n} size={22} />;
          })}
        </div>
      </div>
      {report.clientName && <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-400">{report.clientName}</p>}
      <p className="text-xs text-slate-400">
        {report.dateRange?.from ? `${fmtDate(report.dateRange.from)} — ${fmtDate(report.dateRange.to)}` : tx("Historial completo", "Full history")}
      </p>

      {/* Hero: alcance total. Si no hay campañas, ocupa todo el ancho — el
          desglose orgánico/pauta solo tiene sentido cuando hay ambas cosas
          para comparar; mostrar "X publicaciones propias + Y externas" no le
          dice nada al cliente y se sacó. */}
      <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div
          className={`rounded-2xl bg-cover bg-center p-5 text-white ${campaigns.length > 0 ? "sm:col-span-1" : "sm:col-span-3"}`}
          style={{
            backgroundImage: report.coverBackgroundUrl
              ? `linear-gradient(160deg, ${color}4d, #0f172a66), url(${report.coverBackgroundUrl})`
              : `linear-gradient(160deg, ${color}, #0f172a)`,
          }}
        >
          <div className="text-4xl font-extrabold leading-none">{fmtNum(heroValue)}</div>
          <div className="mt-1.5 text-xs font-bold uppercase tracking-wide text-white/80">
            {tx(`${heroLabel} total${heroSuffix}`, `Total ${heroLabel}${heroSuffix}`)}
          </div>
        </div>
        {campaigns.length > 0 ? (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-sana">
                <Leaf size={13} /> {tx(`${breakdownLabel} orgánico${heroUsesViews && external.length ? "" : " propio"}`, `${heroUsesViews && external.length ? "" : "Own "}organic ${breakdownLabel}`)}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{fmtNum(ownBreakdown)}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{tx(`${ownBreakdownPct}% del total`, `${ownBreakdownPct}% of total`)}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-accent-light">
                <Megaphone size={13} /> {tx(`${breakdownLabel} por pauta`, `Paid ${breakdownLabel}`)}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{fmtNum(campaignsBreakdown)}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{tx(`${campaignsBreakdownPct}% del total`, `${campaignsBreakdownPct}% of total`)}</div>
            </div>
          </>
        ) : null}
      </section>

      {/* Resultados por creador */}
      {creators.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wide text-slate-500">{tx("Resultados por creador", "Results by creator")}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {creators.map((c, i) => (
              <div key={c.key} className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800">
                <div className="flex items-start gap-3">
                  <CreatorAvatar name={c.name} color={i === 0 ? color : `hsl(${(i * 67) % 360} 55% 45%)`} imageUrl={c.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold text-slate-900 dark:text-slate-100">{c.name}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">· {c.count} {c.count === 1 ? tx("publicación", "post") : tx("publicaciones", "posts")}</span>
                    </div>
                    <div className="mt-0.5 text-lg font-extrabold" style={{ color }}>
                      {c.headline.value} <span className="text-xs font-semibold text-slate-400">{c.headline.label}</span>
                    </div>
                    {c.pct && <div className="text-[10px] text-slate-400">{c.pct}</div>}
                  </div>
                </div>
                {c.posts.length > 0 && (
                  <ul className="mt-2 space-y-0.5 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    {c.posts.map((p, j) => (
                      <li key={j} className="truncate">· {p}</li>
                    ))}
                  </ul>
                )}
                {/* Pulgar = me gusta, nube = comentarios, corazón = la suma de
                    los dos (interacciones). Compartidos/Guardados solo si esa
                    red los expone (Instagram no nos da esos dos vía scraping)
                    — un "0" ahí no sería un dato real, sería "no disponible"
                    disfrazado de cifra. */}
                <div className="mt-2 flex items-center justify-around gap-1 border-t border-slate-100 pt-2 dark:border-slate-700">
                  <Stat icon={ThumbsUp} value={fmtNum(c.reactions)} label={tx("Me gusta", "Likes")} tone="bg-accent/10 text-accent-light" />
                  <Stat icon={MessageCircle} value={fmtNum(c.comments)} label={tx("Coment.", "Comm.")} tone="bg-sky-500/10 text-sky-500" />
                  <Stat icon={Heart} value={fmtNum(c.reactions + c.comments)} label={tx("Interacc.", "Interact.")} tone="bg-quemada/10 text-quemada" />
                  {c.shares > 0 && <Stat icon={Share2} value={fmtNum(c.shares)} label={tx("Compart.", "Shares")} tone="bg-sana/10 text-sana" />}
                  {c.saved > 0 && <Stat icon={Bookmark} value={fmtNum(c.saved)} label={tx("Guard.", "Saves")} tone="bg-alerta/10 text-alerta" />}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Top de contenidos */}
      {topContent.length > 0 && (
        <section className="mt-6">
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{tx("Top 5 contenidos", "Top 5 content")}</h2>
          <p className="mb-2 text-[10px] text-slate-400">{tx("Ranking por Views — compara contenido propio y de creadores externos con la misma vara.", "Ranked by Views — compares own and external creators' content by the same yardstick.")}</p>
          <div className="space-y-1.5">
            {topContent.map((p, i) => (
              <div key={p.id || i} className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-white p-2 dark:border-slate-700 dark:bg-slate-800">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                  style={{ background: i === 0 ? color : "#cbd5e1" }}
                >
                  {i + 1}
                </span>
                {p.thumbnailUrl ? (
                  <img src={p.thumbnailUrl} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover" />
                ) : (
                  <span className="h-9 w-9 shrink-0 rounded-md bg-slate-100 dark:bg-slate-700" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-slate-700 dark:text-slate-300">{p.caption}</p>
                  <p className="truncate text-[10px] text-slate-400">{p.creator}</p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-sm font-extrabold" style={{ color }}>
                    {fmtNum(p.views)} <span className="text-[9px] font-semibold uppercase text-slate-400">views</span>
                  </div>
                  {typeof p.er === "number" && <div className="text-[9px] text-slate-400">ER {p.er}%</div>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pauta digital */}
      {campaigns.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">{tx("Resultados de pauta digital", "Paid media results")}</h2>
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-[9px] font-bold uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                  <th className="px-3 py-2 text-left">{tx("Campaña", "Campaign")}</th>
                  <th className="px-3 py-2 text-left">{tx("Plataforma", "Platform")}</th>
                  <th className="px-3 py-2 text-right">{tx("Alcance", "Reach")}</th>
                  <th className="px-3 py-2 text-right">Views</th>
                  <th className="px-3 py-2 text-right">{tx("Interacciones", "Interactions")}</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-slate-900">
                {campaigns.map((c, i) => {
                  const Mark = PLATFORM_MARK[c.platform] || MetaAdsMark;
                  return (
                    <tr key={c.id || i} className="border-b border-slate-50 last:border-0 dark:border-slate-800">
                      <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">{c.name}</td>
                      <td className="px-3 py-2"><Mark size={16} /></td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-700 dark:text-slate-300">{fmtNum(c.reach)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-700 dark:text-slate-300">{fmtNum(c.views)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-700 dark:text-slate-300">{fmtNum(c.interactions)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Hallazgos principales */}
      {insights.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">{tx("Hallazgos principales", "Key findings")}</h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {insights.map((text, i) => {
              const Icon = INSIGHT_ICONS[i % INSIGHT_ICONS.length];
              return (
                <div key={i} className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: color }}>
                    <Icon size={13} />
                  </span>
                  <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">{text}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Conclusiones y recomendaciones */}
      {conclusions.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">{tx("Conclusiones y recomendaciones", "Conclusions and recommendations")}</h2>
          <ul className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
            {conclusions.map((c, i) => (
              <li key={i} className="flex gap-2 text-[12px] leading-relaxed text-slate-700 dark:text-slate-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
                {c}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Cierre — en <section> a propósito: es el unico bloque suelto fuera
          de un <section>, y el CSS de impresion solo protege ".doc-page
          section" contra el salto de pagina. Sin esto, el navegador corta
          esta cajita a la mitad entre pagina 1 y 2. */}
      <section className="mt-6 flex items-start gap-3 rounded-xl p-4 text-white" style={{ background: color }}>
        <Target size={18} className="mt-0.5 shrink-0" />
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-wide text-white/70">{tx("En síntesis", "In summary")}</div>
          <p className="mt-0.5 text-sm leading-relaxed">{closingLine}</p>
        </div>
      </section>
    </DocShell>
  );
}
