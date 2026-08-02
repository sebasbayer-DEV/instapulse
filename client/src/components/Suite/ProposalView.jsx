// Documento de propuesta / cotizacion — vista web + imprimible + link
// publico con boton "Aceptar propuesta" (onAccept solo llega en modo publico).
import { useState } from "react";
import { CheckCircle2, Users, TrendingUp, Radar, Sparkles } from "lucide-react";
import DocShell, { DocHeader, DocSection } from "./DocShell.jsx";
import { fmtNum, fmtCOP } from "../../lib/money.js";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }) : "-");

function MetricPill({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3">
      <Icon size={18} className="shrink-0 text-slate-400" />
      <div className="min-w-0">
        <div className="truncate text-sm font-extrabold text-slate-900">{value}</div>
        <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      </div>
    </div>
  );
}

export default function ProposalView({ proposal, onAccept }) {
  const color = proposal.branding?.color || "#202124";
  const m = proposal.metricsSnapshot;
  const [accepting, setAccepting] = useState(null); // nombre del paquete en proceso
  const [accepted, setAccepted] = useState(proposal.status === "aceptada" ? proposal.acceptedPackage : null);

  const accept = async (pkgName) => {
    if (!onAccept || accepted) return;
    setAccepting(pkgName);
    try {
      await onAccept(pkgName);
      setAccepted(pkgName || proposal.packages[0]?.name);
    } finally {
      setAccepting(null);
    }
  };

  return (
    <DocShell branding={proposal.branding} hideWatermark={proposal.hideWatermark}>
      <DocHeader branding={proposal.branding} title="Propuesta de colaboración" subtitle={fmtDate(proposal.createdAt)} />

      <div className="mt-8">
        <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Preparada para</div>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{proposal.client || "—"}</h1>
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{proposal.intro}</p>
      </div>

      {/* Por que trabajar conmigo: metricas reales de la cuenta */}
      {m && (
        <DocSection color={color} title="¿Por qué trabajar conmigo?">
          <p className="mb-3 text-xs text-slate-500">
            Números reales de <b>@{m.username}</b>, tomados directamente de Instagram — no promesas.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <MetricPill icon={Users} label="Seguidores" value={fmtNum(m.followersCount)} />
            <MetricPill icon={TrendingUp} label={m.erBadge ? `Engagement — ${m.erBadge} para su rango` : "Engagement promedio"} value={`${m.avgER ?? "-"}%`} />
            <MetricPill icon={Radar} label="Alcance promedio por publicación" value={fmtNum(m.avgReach)} />
            <MetricPill icon={Sparkles} label="Formato más fuerte" value={m.bestFormat || "-"} />
          </div>
        </DocSection>
      )}

      {/* Paquetes */}
      <DocSection color={color} title="Opciones de colaboración">
        <div className={`grid gap-4 ${proposal.packages.length > 1 ? "sm:grid-cols-" + Math.min(proposal.packages.length, 3) : ""}`}>
          {proposal.packages.map((pkg) => {
            const isAccepted = accepted === pkg.name;
            return (
              <div
                key={pkg.name}
                className={`relative flex flex-col rounded-2xl border-2 p-4 ${pkg.recommended ? "" : "border-slate-200"}`}
                style={pkg.recommended ? { borderColor: color } : undefined}
              >
                {pkg.recommended && (
                  <span className="absolute -top-2.5 left-4 rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: color }}>
                    Recomendado
                  </span>
                )}
                <div className="text-base font-extrabold text-slate-900">{pkg.name}</div>
                <div className="mt-1 text-xl font-extrabold" style={{ color }}>{fmtCOP(pkg.price)}</div>
                <ul className="mt-3 flex-1 space-y-1.5">
                  {pkg.deliverables.map((d, i) => (
                    <li key={i} className="flex gap-1.5 text-xs text-slate-700">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0" style={{ color }} />
                      {d}
                    </li>
                  ))}
                </ul>
                {pkg.notes && <p className="mt-2 text-[10px] text-slate-500">{pkg.notes}</p>}
                {onAccept && (
                  <button
                    onClick={() => accept(pkg.name)}
                    disabled={!!accepting || !!accepted}
                    className={`no-print mt-3 rounded-lg px-3 py-2 text-xs font-bold text-white transition disabled:opacity-50 ${isAccepted ? "" : "hover:opacity-90"}`}
                    style={{ background: isAccepted ? "#10b981" : color }}
                  >
                    {isAccepted ? "✓ Propuesta aceptada" : accepting === pkg.name ? "Aceptando…" : "Aceptar esta opción"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {accepted && (
          <p className="mt-3 rounded-lg bg-sana/10 p-3 text-center text-xs font-semibold text-sana">
            ¡Gracias! La aceptación fue registrada{accepted !== true ? ` (paquete: ${accepted})` : ""}. El creador se pondrá en contacto para coordinar los siguientes pasos.
          </p>
        )}
      </DocSection>
    </DocShell>
  );
}
