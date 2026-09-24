// Documento del reporte de campaña (vista web + imprimible a PDF).
// Renderiza desde el SNAPSHOT guardado — no llama a la Graph API.
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Heart, MessageCircle, ThumbsUp, Share2, Bookmark, Leaf, Megaphone } from "lucide-react";
import DocShell, { DocHeader, DocSection } from "./DocShell.jsx";
import { fmtNum } from "../../lib/money.js";
import { InstagramMark, TikTokMark, FacebookMark, MetaAdsMark } from "./wizard/icons.jsx";
import { tx, locale } from "../../lib/i18n.js";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: "2-digit", month: "short", year: "numeric" }) : "-");
const PLATFORM_MARK = { facebook: FacebookMark, instagram: InstagramMark, tiktok: TikTokMark, other: MetaAdsMark };

function MetricBox({ label, value, note }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 text-center">
      <div className="text-xl font-extrabold text-slate-900">{value}</div>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      {note && <div className="mt-0.5 text-[10px] text-slate-400">{note}</div>}
    </div>
  );
}

function InitialAvatar({ name, color }) {
  const initial = (name || "?").replace(/^@/, "").charAt(0).toUpperCase();
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white" style={{ background: color }}>
      {initial}
    </div>
  );
}

function Stat({ icon: Icon, value, label, tone }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tone}`}>
        <Icon size={11} />
      </span>
      <div className="min-w-0">
        <div className="truncate text-xs font-extrabold leading-none text-slate-900">{value}</div>
        <div className="mt-0.5 truncate text-[8px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      </div>
    </div>
  );
}

// Documento del Informe Completo (multi-página). El OnePager tiene su
// propio componente (OnePagerView.jsx) con layout de una sola página.
export default function ReportView({ report }) {
  const color = report.branding?.color || "#1e40af";
  const agg = report.aggregates || {};
  const ownPosts = report.sources?.own || [];
  const externals = report.sources?.external || [];
  const campaigns = report.sources?.campaigns || [];
  const isPaidOnly = campaigns.length > 0 && ownPosts.length === 0;
  const totalViews = campaigns.reduce((s, c) => s + (Number(c.views) || 0), 0);
  const totalInteractions = campaigns.reduce((s, c) => s + (Number(c.interactions) || 0), 0);
  const totalReachCampaigns = campaigns.reduce((s, c) => s + (Number(c.reach) || 0), 0);
  const reachCoveragePercent = totalViews > 0 ? Math.round((totalReachCampaigns / totalViews) * 100) : 0;
  const posts = [...ownPosts].sort((a, b) => (b.metrics?.reach || 0) - (a.metrics?.reach || 0));

  // ---- Alcance: orgánico (propio) vs pauta — las dos únicas cosas que
  // realmente SON alcance y por eso se pueden sumar/comparar entre sí ----
  const ownReach = agg.totalReach || 0;
  const campaignsReach = campaigns.reduce((s, c) => s + (Number(c.reach) || 0), 0);
  const totalReachAll = ownReach + campaignsReach;
  const ownReachPct = totalReachAll > 0 ? Math.round((ownReach / totalReachAll) * 100) : 0;
  const campaignsReachPct = totalReachAll > 0 ? 100 - ownReachPct : 0;

  // ---- Resultados por creador: tu cuenta + cada creador externo ----
  const ownUsername = report.accountSnapshot?.username ? `@${report.accountSnapshot.username}` : tx("Tu cuenta", "Your account");
  const creators = [];
  if (ownPosts.length) {
    creators.push({
      key: "own",
      name: ownUsername,
      count: ownPosts.length,
      headline: { label: tx("Alcance", "Reach"), value: fmtNum(ownReach) },
      pct: campaigns.length > 0 ? tx(`${ownReachPct}% del alcance propio+pauta`, `${ownReachPct}% of own+paid reach`) : null,
      reactions: ownPosts.reduce((s, p) => s + (p.metrics?.likes || 0), 0),
      comments: ownPosts.reduce((s, p) => s + (p.metrics?.comments || 0), 0),
      shares: ownPosts.reduce((s, p) => s + (p.metrics?.shares || 0), 0),
      saved: ownPosts.reduce((s, p) => s + (p.metrics?.saved || 0), 0),
    });
  }
  const externalTotalLikes = externals.reduce((s, p) => s + (p.metrics?.likes || 0), 0);
  (agg.externalByCreator || []).forEach((c) => {
    creators.push({
      key: c.creator,
      name: `@${c.creator}`,
      count: c.count,
      headline: { label: "Likes", value: fmtNum(c.likes) },
      pct: externalTotalLikes > 0 ? tx(`${Math.round((c.likes / externalTotalLikes) * 100)}% de los likes externos`, `${Math.round((c.likes / externalTotalLikes) * 100)}% of external likes`) : null,
      reactions: c.likes,
      comments: c.comments,
      shares: c.shares || 0,
      saved: c.saved || 0,
    });
  });

  // ---- Top 5 contenidos: todos los creadores compiten por Engagement Rate
  // (%) — la única métrica comparable entre alcance propio y likes externos.
  const rankable = [
    ...ownPosts.map((p) => ({
      id: p.id,
      thumbnailUrl: p.thumbnailUrl,
      caption: p.caption?.slice(0, 60) || p.format,
      creator: ownUsername,
      er: p.metrics?.engagementRate,
      secondary: { label: tx("Alcance", "Reach"), value: fmtNum(p.metrics?.reach) },
    })),
    ...externals.map((p) => ({
      id: p.id,
      thumbnailUrl: p.thumbnailUrl,
      caption: p.caption?.slice(0, 60) || p.type,
      creator: `@${p.accountName}`,
      er: p.metrics?.erEstimated,
      secondary: { label: "Likes", value: fmtNum(p.metrics?.likes) },
    })),
  ].filter((p) => typeof p.er === "number");
  const topContent = [...rankable].sort((a, b) => b.er - a.er).slice(0, 5);

  // Datos de graficos (a partir del snapshot).
  const chronological = [...ownPosts].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const evolution = chronological.map((p, i) => ({
    name: p.timestamp ? new Date(p.timestamp).toLocaleDateString(locale(), { day: "2-digit", month: "2-digit" }) : `#${i + 1}`,
    alcance: p.metrics?.reach || 0,
  }));
  const comparison = posts.slice(0, 10).map((p, i) => ({
    name: `#${i + 1}`,
    alcance: p.metrics?.reach || 0,
    interacciones: (p.metrics?.likes || 0) + (p.metrics?.comments || 0) + (p.metrics?.saved || 0) + (p.metrics?.shares || 0),
  }));

  const periodo = report.dateRange?.from
    ? `${fmtDate(report.dateRange.from)} — ${fmtDate(report.dateRange.to)}`
    : chronological.length
      ? `${fmtDate(chronological[0]?.timestamp)} — ${fmtDate(chronological[chronological.length - 1]?.timestamp)}`
      : null;

  return (
    <DocShell branding={report.branding} hideWatermark={report.hideWatermark} fontFamily={report.fontFamily}>
      {/* Portada */}
      {isPaidOnly && (
        <div className="mb-4 flex justify-end">
          <button onClick={() => window.location.href = window.location.href} className="flex items-center gap-1.5 rounded-lg border border-yellow-400 bg-yellow-50 px-3 py-2 text-xs font-semibold text-yellow-900 hover:bg-yellow-100">
            🔄 {tx("Volver a generar informe", "Regenerate report")}
          </button>
        </div>
      )}
      <DocHeader
        branding={report.branding}
        clientLogoDataUrl={report.clientLogoDataUrl}
        ownContent={ownPosts.length > 0}
        title={tx("Reporte de campaña", "Campaign report")}
        subtitle={tx(`Generado el ${fmtDate(report.createdAt)}`, `Generated on ${fmtDate(report.createdAt)}`)}
      />
      <div
        className="mt-8 rounded-2xl bg-cover bg-center p-6 text-white"
        style={{
          backgroundImage: report.coverImageDataUrl
            ? `linear-gradient(160deg, rgba(0,0,0,0.4), rgba(0,0,0,0.5)), url(${report.coverImageDataUrl})`
            : report.coverBackgroundUrl
            ? `linear-gradient(160deg, ${color}4d, #0f172a66), url(${report.coverBackgroundUrl})`
            : `linear-gradient(160deg, ${color}, ${color})`,
        }}
      >
        <h1 className="text-2xl font-extrabold leading-tight">{report.name}</h1>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm opacity-90">
          {report.clientName && <span>{tx("Cliente", "Client")}: <b>{report.clientName}</b></span>}
          {periodo && <span>{tx("Periodo", "Period")}: <b>{periodo}</b></span>}
          {report.accountSnapshot?.username && <span>{tx("Cuenta", "Account")}: <b>@{report.accountSnapshot.username}</b></span>}
        </div>
      </div>
      {/* Métricas de pauta digital (solo cuando no hay posts propios) */}
      {isPaidOnly && (
        <div className="mt-6 space-y-6">
          {/* Métricas principales */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border-2 border-slate-900 bg-slate-900 p-6 text-white">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-yellow-400 mb-2">
                <span>👁️</span> {tx("Views totales", "Total views")}
              </div>
              <div className="text-4xl font-black">{fmtNum(totalViews)}</div>
              <div className="mt-2 text-xs text-slate-300">{tx(`${campaigns.length} contenidos promocionados`, `${campaigns.length} promoted posts`)}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 p-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-600 mb-2">
                <span>👥</span> {tx("Interacciones totales", "Total interactions")}
              </div>
              <div className="text-3xl font-black text-slate-900">{fmtNum(totalInteractions)}</div>
              <div className="mt-2 text-xs text-slate-500">{totalViews > 0 ? Math.round((totalInteractions / totalViews) * 100) : 0}{tx("/1k interacciones por views", "/1k interactions per views")}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 p-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-600 mb-2">
                <span>🎯</span> {tx("Alcance", "Reach")}
              </div>
              <div className="text-3xl font-black text-slate-900">{fmtNum(totalReachCampaigns)}</div>
              <div className="mt-2 text-xs text-slate-500">{tx(`${reachCoveragePercent}% del volumen de views`, `${reachCoveragePercent}% of view volume`)}</div>
            </div>
          </div>
          {/* Conclusión destacada */}
          {report.narrative?.conclusions?.[0] && (
            <div className="rounded-2xl border-2 border-yellow-400 bg-yellow-50 p-4">
              <div className="flex gap-3">
                <span className="text-2xl">⭐</span>
                <div className="flex-1">
                  <p className="font-bold text-slate-900 text-sm">{report.narrative.conclusions[0]}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ubicaciones y Segmentaciones */}
      {isPaidOnly && campaigns.some(c => c.locations || c.specialSegments) && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {campaigns[0]?.locations && (
            <div className="rounded-2xl border border-slate-200 p-6">
              <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                <span>📍</span> {tx("Ubicaciones principales", "Top locations")}
              </h3>
              <div className="space-y-2 text-xs">
                {campaigns[0].locations.split("\n").filter(l => l.trim()).map((line, i) => {
                  const [place, pct] = line.split(/\s+(?=\d)/);
                  return (
                    <div key={i} className="flex items-center justify-between">
                      <span className="text-slate-600">{place?.trim()}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div className="h-full bg-yellow-400" style={{width: pct || "0%"}}></div>
                        </div>
                        <span className="font-bold text-slate-900 w-10 text-right">{pct}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {campaigns[0]?.specialSegments && (
            <div className="rounded-2xl border border-slate-200 p-6">
              <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                <span>🎯</span> {tx("Segmentaciones especiales", "Special segments")}
              </h3>
              <div className="space-y-2 text-xs">
                {campaigns[0].specialSegments.split("\n").filter(l => l.trim()).map((line, i) => {
                  const [seg, pct] = line.split(/\s+(?=\d)/);
                  return (
                    <div key={i} className="flex items-center justify-between">
                      <span className="text-slate-600">{seg?.trim()}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div className="h-full bg-yellow-400" style={{width: pct || "0%"}}></div>
                        </div>
                        <span className="font-bold text-slate-900 w-10 text-right">{pct}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
      {/* Resumen ejecutivo */}
      {report.narrative?.summary?.length > 0 && (
        <DocSection color={color} title={tx("Resumen ejecutivo", "Executive summary")}>
          <ul className="space-y-2">
            {report.narrative.summary.map((b, i) => (
              <li key={i} className="flex gap-2 text-sm leading-relaxed text-slate-700">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
                {b}
              </li>
            ))}
          </ul>
        </DocSection>
      )}

      {/* Metricas agregadas — solo si hay posts propios (alcance, guardados
          y ER real existen unicamente para la cuenta del usuario) */}
      {posts.length > 0 && (
        <DocSection color={color} title={tx("Métricas de la campaña", "Campaign metrics")}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricBox label={tx("Alcance total", "Total reach")} value={fmtNum(agg.totalReach)} note={agg.vsAccountReachPct != null ? `${agg.vsAccountReachPct >= 0 ? "+" : ""}${agg.vsAccountReachPct}% ${tx("vs promedio de la cuenta", "vs account average")}` : null} />
            <MetricBox label={tx("Interacciones", "Interactions")} value={fmtNum(agg.totalInteractions)} />
            {agg.avgER != null && <MetricBox label={tx("ER promedio", "Avg. ER")} value={`${agg.avgER}%`} note={agg.vsAccountERPct != null ? `${agg.vsAccountERPct >= 0 ? "+" : ""}${agg.vsAccountERPct}% ${tx("vs promedio", "vs average")}` : null} />}
            <MetricBox label={tx("Guardados", "Saves")} value={fmtNum(agg.totalSaved)} />
            <MetricBox label={tx("Compartidos", "Shares")} value={fmtNum(agg.totalShares)} />
            {agg.totalViews > 0 && <MetricBox label={tx("Reproducciones", "Plays")} value={fmtNum(agg.totalViews)} />}
          </div>
        </DocSection>
      )}

      {/* Alcance: orgánico (propio) vs pauta — solo si hay campañas cargadas */}
      {campaigns.length > 0 && (
        <DocSection color={color} title={tx("Alcance: orgánico vs pauta digital", "Reach: organic vs paid media")}>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-sana">
                <Leaf size={13} /> {tx("Orgánico propio", "Own organic")}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">{fmtNum(ownReach)}</div>
              <div className="text-[11px] text-slate-500">{tx(`${ownReachPct}% del alcance total`, `${ownReachPct}% of total reach`)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-accent-light">
                <Megaphone size={13} /> {tx("Pauta digital", "Paid media")}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">{fmtNum(campaignsReach)}</div>
              <div className="text-[11px] text-slate-500">{tx(`${campaignsReachPct}% del alcance total`, `${campaignsReachPct}% of total reach`)}</div>
            </div>
          </div>
          <p className="mt-3 text-[10px] text-slate-400">
            {tx(
              `Alcance total combinado: ${fmtNum(totalReachAll)}. Solo se suman aquí las dos fuentes que de verdad son "alcance" (cuentas únicas): tus publicaciones y las campañas pagas.`,
              `Combined total reach: ${fmtNum(totalReachAll)}. Only the two sources that truly are "reach" (unique accounts) are added here: your posts and paid campaigns.`
            )}
          </p>
        </DocSection>
      )}

      {/* Resultados por creador: tu cuenta + cada creador externo */}
      {creators.length > 0 && (
        <DocSection color={color} title={tx("Resultados por creador", "Results by creator")}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {creators.map((c, i) => (
              <div key={c.key} className="rounded-xl border border-slate-200 p-3.5">
                <div className="flex items-start gap-3">
                  <InitialAvatar name={c.name} color={i === 0 ? color : `hsl(${(i * 67) % 360} 55% 45%)`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold text-slate-900">{c.name}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">· {tx(`${c.count} publicación${c.count === 1 ? "" : "es"}`, `${c.count} post${c.count === 1 ? "" : "s"}`)}</span>
                    </div>
                    <div className="mt-0.5 text-lg font-extrabold" style={{ color }}>
                      {c.headline.value} <span className="text-xs font-semibold text-slate-400">{c.headline.label}</span>
                    </div>
                    {c.pct && <div className="text-[10px] text-slate-400">{c.pct}</div>}
                  </div>
                </div>
                {/* Pulgar = me gusta, nube = comentarios, corazón = suma de los
                    dos. Compartidos/Guardados solo si la red los expone. */}
                <div className="mt-2 flex items-center justify-around gap-1 border-t border-slate-100 pt-2">
                  <Stat icon={ThumbsUp} value={fmtNum(c.reactions)} label={tx("Me gusta", "Likes")} tone="bg-accent/10 text-accent-light" />
                  <Stat icon={MessageCircle} value={fmtNum(c.comments)} label={tx("Coment.", "Comm.")} tone="bg-sky-500/10 text-sky-500" />
                  <Stat icon={Heart} value={fmtNum(c.reactions + c.comments)} label={tx("Interacc.", "Interact.")} tone="bg-quemada/10 text-quemada" />
                  {c.shares > 0 && <Stat icon={Share2} value={fmtNum(c.shares)} label={tx("Compart.", "Shares")} tone="bg-sana/10 text-sana" />}
                  {c.saved > 0 && <Stat icon={Bookmark} value={fmtNum(c.saved)} label={tx("Guard.", "Saves")} tone="bg-alerta/10 text-alerta" />}
                </div>
              </div>
            ))}
          </div>
        </DocSection>
      )}

      {/* Top 5 contenidos: todos los creadores compiten por Engagement Rate */}
      {topContent.length > 0 && (
        <DocSection color={color} title={tx("Top 5 contenidos", "Top 5 posts")}>
          <p className="mb-3 text-[10px] text-slate-400">{tx("Ranking por Engagement Rate — compara contenido propio y de creadores externos con la misma vara.", "Ranked by Engagement Rate — compares own and external creator content on the same scale.")}</p>
          <div className="space-y-1.5">
            {topContent.map((p, i) => (
              <div key={p.id || i} className="flex items-center gap-2.5 rounded-lg border border-slate-100 p-2">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                  style={{ background: i === 0 ? color : "#cbd5e1" }}
                >
                  {i + 1}
                </span>
                {p.thumbnailUrl ? (
                  <img src={p.thumbnailUrl} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover" />
                ) : (
                  <span className="h-10 w-10 shrink-0 rounded-md bg-slate-100" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-700">{p.caption}</p>
                  <p className="truncate text-[10px] text-slate-400">
                    {p.creator} · {p.secondary.label} {p.secondary.value}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-extrabold" style={{ color }}>
                  {p.er}% <span className="text-[9px] font-semibold uppercase text-slate-400">ER</span>
                </span>
              </div>
            ))}
          </div>
        </DocSection>
      )}

      {/* Graficos */}
      {evolution.length > 1 && (
        <DocSection color={color} title={tx("Evolución del alcance", "Reach over time")}>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={evolution} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={52} />
                <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Line type="monotone" dataKey="alcance" name={tx("Alcance", "Reach")} stroke={color} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </DocSection>
      )}
      {comparison.length > 1 && report.options?.includeComparative !== false && (
        <DocSection color={color} title={tx("Comparación entre publicaciones", "Post comparison")}>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparison} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={52} />
                <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Bar dataKey="alcance" name={tx("Alcance", "Reach")} fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">{tx("Publicaciones ordenadas por rendimiento (#1 = mayor alcance).", "Posts ranked by performance (#1 = highest reach).")}</p>
        </DocSection>
      )}

      {/* Detalle por publicacion — solo posts propios */}
      {posts.length > 0 && (
      <DocSection color={color} title={tx("Detalle por publicación", "Post breakdown")}>
        <div className="space-y-3">
          {posts.map((p, i) => (
            <div key={p.id || i} className="flex gap-3 rounded-xl border border-slate-200 p-3">
              {p.thumbnailUrl ? (
                <img src={p.thumbnailUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-lg font-extrabold text-slate-400">#{i + 1}</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full px-2 py-0.5 font-bold text-white" style={{ background: color }}>{p.format}</span>
                  <span className="text-slate-500">{fmtDate(p.timestamp)}</span>
                  <span className="rounded-full bg-sana/15 px-2 py-0.5 font-semibold text-sana">{tx("métricas completas", "full metrics")}</span>
                  {p.permalink && (
                    <a href={p.permalink} target="_blank" rel="noreferrer" className="text-accent-light hover:underline no-print">{tx("Ver post", "View post")}</a>
                  )}
                </div>
                {p.caption && <p className="mt-1 truncate text-xs text-slate-600">{p.caption}</p>}
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-600">
                  <span>{tx("Alcance", "Reach")} <b className="text-slate-900">{fmtNum(p.metrics?.reach)}</b></span>
                  <span>Likes <b className="text-slate-900">{fmtNum(p.metrics?.likes)}</b></span>
                  <span>{tx("Comentarios", "Comments")} <b className="text-slate-900">{fmtNum(p.metrics?.comments)}</b></span>
                  <span>{tx("Guardados", "Saves")} <b className="text-slate-900">{fmtNum(p.metrics?.saved)}</b></span>
                  <span>{tx("Compartidos", "Shares")} <b className="text-slate-900">{fmtNum(p.metrics?.shares)}</b></span>
                  {p.metrics?.views > 0 && <span>Views <b className="text-slate-900">{fmtNum(p.metrics.views)}</b></span>}
                  {p.metrics?.engagementRate != null && <span>ER <b className="text-slate-900">{p.metrics.engagementRate}%</b></span>}
                </div>
              </div>
            </div>
          ))}

        </div>
      </DocSection>
      )}

      {/* Publicaciones externas: detalle post por post (el resumen agregado por
          creador ya está más arriba, en "Resultados por creador") */}
      {externals.length > 0 && (
        <DocSection color={color} title={tx("Detalle de publicaciones externas", "External posts breakdown")}>
          {/* Resumen general de externos (solo lo que cada red expone) */}
          {(() => {
            const tot = (k) => externals.reduce((s, p) => s + (p.metrics?.[k] || 0), 0);
            return (
              <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetricBox label={tx("Publicaciones", "Posts")} value={fmtNum(externals.length)} />
                <MetricBox label="Likes" value={fmtNum(tot("likes"))} />
                <MetricBox label={tx("Comentarios", "Comments")} value={fmtNum(tot("comments"))} />
                {tot("views") > 0 && <MetricBox label="Views" value={fmtNum(tot("views"))} />}
                {tot("shares") > 0 && <MetricBox label={tx("Compartidos", "Shares")} value={fmtNum(tot("shares"))} />}
                {tot("saved") > 0 && <MetricBox label={tx("Guardados", "Saves")} value={fmtNum(tot("saved"))} />}
              </div>
            );
          })()}
          <p className="mb-4 text-[10px] text-slate-400">
            {tx(
              "Publicaciones de terceros: se muestran solo las métricas que cada red expone públicamente. El ER se estima como (likes + comentarios) / seguidores del creador.",
              "Third-party posts: only the metrics each network exposes publicly are shown. ER is estimated as (likes + comments) / creator followers."
            )}
          </p>

          {/* Un bloque por creador con su resumen y sus publicaciones */}
          <div className="space-y-4">
            {(report.aggregates?.externalByCreator || [{ creator: null }]).map((g) => {
              const creatorPosts = g.creator == null ? externals : externals.filter((p) => (p.accountName || "externo") === g.creator);
              return (
                <div key={g.creator || "todos"} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-extrabold text-white" style={{ background: color }}>
                      @{g.creator || tx("externo", "external")}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {tx(`${creatorPosts.length} publicación${creatorPosts.length === 1 ? "" : "es"}`, `${creatorPosts.length} post${creatorPosts.length === 1 ? "" : "s"}`)}
                      {g.followers > 0 && <> · {fmtNum(g.followers)} {tx("seguidores", "followers")}</>}
                      {g.creator != null && <> · {fmtNum(g.likes)} likes · {fmtNum(g.comments)} {tx("comentarios", "comments")}{g.views > 0 && <> · {fmtNum(g.views)} views</>}</>}
                      {g.erEstimated != null && <> · ER est. <b className="text-slate-700">{g.erEstimated}%</b></>}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {creatorPosts.map((p, i) => (
                      <div key={p.id || `ext-${i}`} className="flex gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2.5">
                        {p.thumbnailUrl ? (
                          <img src={p.thumbnailUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-[9px] font-bold uppercase text-slate-500">{tx("Externa", "External")}</div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className={`rounded-full px-2 py-0.5 font-bold text-white ${p.network === "tiktok" ? "bg-slate-900" : "bg-gradient-to-r from-pink-500 to-orange-400"}`}>
                              {p.network === "tiktok" ? "TikTok" : "Instagram"}
                            </span>
                            <span className="rounded-full bg-slate-300 px-2 py-0.5 font-bold text-slate-700">{p.type}</span>
                            {p.timestamp && <span className="text-slate-500">{fmtDate(p.timestamp)}</span>}
                            <span className="rounded-full bg-alerta/15 px-2 py-0.5 font-semibold text-alerta">{tx("métricas públicas", "public metrics")}</span>
                            <a href={p.url} target="_blank" rel="noreferrer" className="text-accent-light hover:underline no-print">{tx("Ver post", "View post")}</a>
                          </div>
                          {p.caption && <p className="mt-0.5 truncate text-xs text-slate-600">{p.caption}</p>}
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-600">
                            <span>Likes <b className="text-slate-900">{fmtNum(p.metrics?.likes)}</b></span>
                            <span>{tx("Comentarios", "Comments")} <b className="text-slate-900">{fmtNum(p.metrics?.comments)}</b></span>
                            {p.metrics?.views > 0 && <span>Views <b className="text-slate-900">{fmtNum(p.metrics.views)}</b></span>}
                            {p.metrics?.shares > 0 && <span>{tx("Compartidos", "Shares")} <b className="text-slate-900">{fmtNum(p.metrics.shares)}</b></span>}
                            {p.metrics?.saved > 0 && <span>{tx("Guardados", "Saves")} <b className="text-slate-900">{fmtNum(p.metrics.saved)}</b></span>}
                            {p.metrics?.erEstimated != null && <span>ER est. <b className="text-slate-900">{p.metrics.erEstimated}%</b></span>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </DocSection>
      )}

      {/* Resultados de pauta digital */}
      {campaigns.length > 0 && (
        <DocSection color={color} title={tx("Resultados de pauta digital", "Paid media results")}>
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-[9px] font-bold uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2 text-left">{tx("Campaña", "Campaign")}</th>
                  <th className="px-3 py-2 text-left">{tx("Plataforma", "Platform")}</th>
                  <th className="px-3 py-2 text-right">{tx("Alcance", "Reach")}</th>
                  <th className="px-3 py-2 text-right">Views</th>
                  <th className="px-3 py-2 text-right">{tx("Interacciones", "Interactions")}</th>
                  <th className="px-3 py-2 text-right">{tx("ER estimado", "Estimated ER")}</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c, i) => {
                  const Mark = PLATFORM_MARK[c.platform] || MetaAdsMark;
                  const er = c.reach > 0 ? Number(((c.interactions / c.reach) * 100).toFixed(2)) : null;
                  return (
                    <tr key={c.id || i} className="border-b border-slate-50 last:border-0">
                      <td className="px-3 py-2 font-bold text-slate-800">{c.name}</td>
                      <td className="px-3 py-2"><Mark size={16} /></td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-700">{fmtNum(c.reach)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-700">{fmtNum(c.views)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-700">{fmtNum(c.interactions)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-700">{er != null ? `${er}%` : "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </DocSection>
      )}

      {/* Conclusiones (= "Recomendaciones IA" en el paso de personalización) */}
      {report.narrative?.conclusions?.length > 0 && report.options?.includeAI !== false && (
        <DocSection color={color} title={tx("Conclusiones y recomendaciones", "Conclusions and recommendations")}>
          <ul className="space-y-2">
            {report.narrative.conclusions.map((b, i) => (
              <li key={i} className="flex gap-2 text-sm leading-relaxed text-slate-700">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
                {b}
              </li>
            ))}
          </ul>
        </DocSection>
      )}
    </DocShell>
  );
}
