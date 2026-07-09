// Documento del reporte de campaña (vista web + imprimible a PDF).
// Renderiza desde el SNAPSHOT guardado — no llama a la Graph API.
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import DocShell, { DocHeader, DocSection } from "./DocShell.jsx";
import { fmtNum } from "../../lib/money.js";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }) : "-");

function MetricBox({ label, value, note }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 text-center">
      <div className="text-xl font-extrabold text-slate-900">{value}</div>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      {note && <div className="mt-0.5 text-[10px] text-slate-400">{note}</div>}
    </div>
  );
}

export default function ReportView({ report }) {
  // El OnePager usa violeta para distinguirse a simple vista del informe
  // completo (que usa el color del branding) mientras no tenga plantilla propia.
  const isOnePager = report.type === "onepager";
  const color = isOnePager ? "#7c3aed" : (report.branding?.color || "#1e40af");
  const agg = report.aggregates || {};
  const ownPosts = report.sources?.own || [];
  const externals = report.sources?.external || [];
  const posts = [...ownPosts].sort((a, b) => (b.metrics?.reach || 0) - (a.metrics?.reach || 0));

  // Datos de graficos (a partir del snapshot).
  const chronological = [...ownPosts].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const evolution = chronological.map((p, i) => ({
    name: p.timestamp ? new Date(p.timestamp).toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit" }) : `#${i + 1}`,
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
    <DocShell branding={report.branding} hideWatermark={report.hideWatermark}>
      {/* Portada */}
      <DocHeader branding={report.branding} title={isOnePager ? "OnePager ejecutivo" : "Reporte de campaña"} subtitle={`Generado el ${fmtDate(report.createdAt)}`} />
      <div className="mt-8 rounded-2xl p-6 text-white" style={{ background: color }}>
        <h1 className="text-2xl font-extrabold leading-tight">{report.name}</h1>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm opacity-90">
          {report.clientName && <span>Cliente: <b>{report.clientName}</b></span>}
          {periodo && <span>Periodo: <b>{periodo}</b></span>}
          {report.accountSnapshot?.username && <span>Cuenta: <b>@{report.accountSnapshot.username}</b></span>}
        </div>
      </div>

      {/* Resumen ejecutivo */}
      {report.narrative?.summary?.length > 0 && (
        <DocSection color={color} title="Resumen ejecutivo">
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
        <DocSection color={color} title="Métricas de la campaña">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricBox label="Alcance total" value={fmtNum(agg.totalReach)} note={agg.vsAccountReachPct != null ? `${agg.vsAccountReachPct >= 0 ? "+" : ""}${agg.vsAccountReachPct}% vs promedio de la cuenta` : null} />
            <MetricBox label="Interacciones" value={fmtNum(agg.totalInteractions)} />
            {agg.avgER != null && <MetricBox label="ER promedio" value={`${agg.avgER}%`} note={agg.vsAccountERPct != null ? `${agg.vsAccountERPct >= 0 ? "+" : ""}${agg.vsAccountERPct}% vs promedio` : null} />}
            <MetricBox label="Guardados" value={fmtNum(agg.totalSaved)} />
            <MetricBox label="Compartidos" value={fmtNum(agg.totalShares)} />
            {agg.totalViews > 0 && <MetricBox label="Reproducciones" value={fmtNum(agg.totalViews)} />}
          </div>
        </DocSection>
      )}

      {/* Graficos */}
      {evolution.length > 1 && (
        <DocSection color={color} title="Evolución del alcance">
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={evolution} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={52} />
                <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Line type="monotone" dataKey="alcance" stroke={color} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </DocSection>
      )}
      {comparison.length > 1 && (
        <DocSection color={color} title="Comparación entre publicaciones">
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparison} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={52} />
                <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", fontSize: 12 }} />
                <Bar dataKey="alcance" fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">Publicaciones ordenadas por rendimiento (#1 = mayor alcance).</p>
        </DocSection>
      )}

      {/* Detalle por publicacion — solo posts propios */}
      {posts.length > 0 && (
      <DocSection color={color} title="Detalle por publicación">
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
                  <span className="rounded-full bg-sana/15 px-2 py-0.5 font-semibold text-sana">métricas completas</span>
                  {p.permalink && (
                    <a href={p.permalink} target="_blank" rel="noreferrer" className="text-accent-light hover:underline no-print">Ver post</a>
                  )}
                </div>
                {p.caption && <p className="mt-1 truncate text-xs text-slate-600">{p.caption}</p>}
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-600">
                  <span>Alcance <b className="text-slate-900">{fmtNum(p.metrics?.reach)}</b></span>
                  <span>Likes <b className="text-slate-900">{fmtNum(p.metrics?.likes)}</b></span>
                  <span>Comentarios <b className="text-slate-900">{fmtNum(p.metrics?.comments)}</b></span>
                  <span>Guardados <b className="text-slate-900">{fmtNum(p.metrics?.saved)}</b></span>
                  <span>Compartidos <b className="text-slate-900">{fmtNum(p.metrics?.shares)}</b></span>
                  {p.metrics?.views > 0 && <span>Views <b className="text-slate-900">{fmtNum(p.metrics.views)}</b></span>}
                  {p.metrics?.engagementRate != null && <span>ER <b className="text-slate-900">{p.metrics.engagementRate}%</b></span>}
                </div>
              </div>
            </div>
          ))}

        </div>
      </DocSection>
      )}

      {/* Publicaciones externas: resumen general + desglose por creador */}
      {externals.length > 0 && (
        <DocSection color={color} title="Publicaciones externas por creador">
          {/* Resumen general de externos (solo lo que cada red expone) */}
          {(() => {
            const tot = (k) => externals.reduce((s, p) => s + (p.metrics?.[k] || 0), 0);
            return (
              <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetricBox label="Publicaciones" value={fmtNum(externals.length)} />
                <MetricBox label="Likes" value={fmtNum(tot("likes"))} />
                <MetricBox label="Comentarios" value={fmtNum(tot("comments"))} />
                {tot("views") > 0 && <MetricBox label="Views" value={fmtNum(tot("views"))} />}
                {tot("shares") > 0 && <MetricBox label="Compartidos" value={fmtNum(tot("shares"))} />}
                {tot("saved") > 0 && <MetricBox label="Guardados" value={fmtNum(tot("saved"))} />}
              </div>
            );
          })()}
          <p className="mb-4 text-[10px] text-slate-400">
            Publicaciones de terceros: se muestran solo las métricas que cada red expone públicamente. El ER se estima
            como (likes + comentarios) / seguidores del creador.
          </p>

          {/* Un bloque por creador con su resumen y sus publicaciones */}
          <div className="space-y-4">
            {(report.aggregates?.externalByCreator || [{ creator: null }]).map((g) => {
              const creatorPosts = g.creator == null ? externals : externals.filter((p) => (p.accountName || "externo") === g.creator);
              return (
                <div key={g.creator || "todos"} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-extrabold text-white" style={{ background: color }}>
                      @{g.creator || "externo"}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {creatorPosts.length} publicación{creatorPosts.length === 1 ? "" : "es"}
                      {g.followers > 0 && <> · {fmtNum(g.followers)} seguidores</>}
                      {g.creator != null && <> · {fmtNum(g.likes)} likes · {fmtNum(g.comments)} comentarios{g.views > 0 && <> · {fmtNum(g.views)} views</>}</>}
                      {g.erEstimated != null && <> · ER est. <b className="text-slate-700">{g.erEstimated}%</b></>}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {creatorPosts.map((p, i) => (
                      <div key={p.id || `ext-${i}`} className="flex gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2.5">
                        {p.thumbnailUrl ? (
                          <img src={p.thumbnailUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-[9px] font-bold uppercase text-slate-500">Externa</div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className={`rounded-full px-2 py-0.5 font-bold text-white ${p.network === "tiktok" ? "bg-slate-900" : "bg-gradient-to-r from-pink-500 to-orange-400"}`}>
                              {p.network === "tiktok" ? "TikTok" : "Instagram"}
                            </span>
                            <span className="rounded-full bg-slate-300 px-2 py-0.5 font-bold text-slate-700">{p.type}</span>
                            {p.timestamp && <span className="text-slate-500">{fmtDate(p.timestamp)}</span>}
                            <span className="rounded-full bg-alerta/15 px-2 py-0.5 font-semibold text-alerta">métricas públicas</span>
                            <a href={p.url} target="_blank" rel="noreferrer" className="text-accent-light hover:underline no-print">Ver post</a>
                          </div>
                          {p.caption && <p className="mt-0.5 truncate text-xs text-slate-600">{p.caption}</p>}
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-600">
                            <span>Likes <b className="text-slate-900">{fmtNum(p.metrics?.likes)}</b></span>
                            <span>Comentarios <b className="text-slate-900">{fmtNum(p.metrics?.comments)}</b></span>
                            {p.metrics?.views > 0 && <span>Views <b className="text-slate-900">{fmtNum(p.metrics.views)}</b></span>}
                            {p.metrics?.shares > 0 && <span>Compartidos <b className="text-slate-900">{fmtNum(p.metrics.shares)}</b></span>}
                            {p.metrics?.saved > 0 && <span>Guardados <b className="text-slate-900">{fmtNum(p.metrics.saved)}</b></span>}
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

      {/* Conclusiones */}
      {report.narrative?.conclusions?.length > 0 && (
        <DocSection color={color} title="Conclusiones y recomendaciones">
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
