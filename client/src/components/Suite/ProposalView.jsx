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

function RichText({ value, className="" }) {
  const parts=String(value||"").split(/(\*\*[^*]+\*\*|==[^=]+==)/g);
  return <span className={`whitespace-pre-line ${className}`}>{parts.map((part,i)=>part.startsWith("**")&&part.endsWith("**")?<strong key={i}>{part.slice(2,-2)}</strong>:part.startsWith("==")&&part.endsWith("==")?<mark key={i} className="rounded bg-yellow-200 px-0.5 text-inherit">{part.slice(2,-2)}</mark>:part)}</span>;
}

export default function ProposalView({ proposal, onAccept }) {
  const color = proposal.branding?.color || "#202124";
  const m = proposal.metricsSnapshot;
  const [accepting, setAccepting] = useState(null); // nombre del paquete en proceso
  const [accepted, setAccepted] = useState(proposal.status === "aceptada" ? proposal.acceptedPackage : null);
  const en = proposal.language === "en";
  const trm = Number(proposal.trm) || 1;
  const display = proposal.currencyDisplay || "cop";
  const primary = proposal.primaryCurrency || "COP";
  const format = (n, currency) => new Intl.NumberFormat(en ? "en-US" : "es-CO", { style: "currency", currency, maximumFractionDigits: currency === "COP" ? 0 : 2 }).format(Number(n) || 0);
  const cash = (cop) => { const copText=format(cop,"COP"), usdText=format(Number(cop)/trm,"USD"); if(display==="cop")return copText;if(display==="usd")return usdText;return primary==="USD"?`${usdText} · ${copText}`:`${copText} · ${usdText}`; };
  const items = proposal.items || [];
  const itemTotal = (x) => Number(x.quantity || 0) * Number(x.unitPrice || 0) * (proposal.pricingType === "hourly" ? Number(x.months || 1) : 1);
  const total = items.reduce((sum, x) => sum + itemTotal(x), 0);
  const hasPriceTables = items.some((x) => x.priceOptions?.length);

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
      <div className="flex min-h-[820px] flex-col"><DocHeader branding={proposal.branding} title={proposal.title || (en ? "Commercial proposal" : "Propuesta comercial")} subtitle={fmtDate(proposal.createdAt)} />

      <div className="mt-8">
        <div className="text-xs font-bold uppercase tracking-widest text-slate-500">{en ? "Prepared for" : "Preparada para"}</div>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{proposal.client || "—"}</h1>
        {proposal.clientData && <p className="mt-1 text-xs text-slate-500">{[proposal.clientData.contactName, proposal.clientData.taxId, proposal.clientData.email, proposal.clientData.city].filter(Boolean).join(" · ")}</p>}
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{proposal.intro}</p>
      </div><div className="mt-auto pt-12 text-xs text-slate-500">{proposal.issuer?.name}{proposal.issuer?.website?` · ${proposal.issuer.website}`:""}</div></div>

      <div className="break-before-page border-t-4 pt-8 print:mt-0" style={{borderColor:color}}><DocHeader branding={proposal.branding} title={en?"Commercial offer":"Oferta comercial"} subtitle={proposal.client} />

      {items.length > 0 && <DocSection color={color} title={proposal.pricingType === "hourly" ? (en ? "Team, hours and monthly budget" : "Equipo, horas y presupuesto mensual") : (en ? "Scope and investment" : "Alcance e inversión")}>
        <div className="space-y-4">{items.map((x,i)=>x.priceOptions?.length?<div key={i} className="overflow-x-auto rounded-xl border border-slate-200"><div className="p-3"><h3 className="text-sm font-extrabold" style={{color}}>{x.name}</h3>{x.description&&<p className="mt-1 text-xs leading-relaxed text-slate-600"><RichText value={x.description}/></p>}</div><table className="w-full min-w-max text-left text-[11px]"><thead style={{background:color}} className="text-white"><tr><th className="p-2">{en?"Service":"Servicio"}</th><th className="p-2">{en?"Description":"Descripción"}</th>{(x.customColumns||[]).map(c=><th key={c.id} className="p-2">{c.label}</th>)}<th className="p-2 text-right">{en?"Qty":"Cant."}</th><th className="p-2 text-right">{en?"Unit price":"V. unitario"}</th><th className="p-2 text-right">Total</th></tr></thead><tbody>{x.priceOptions.map((o,j)=>{const qty=Number(o.quantity)||1;const unit=Number(o.unitPrice??o.priceCop)||0;return <tr key={j} className={`border-t border-slate-200 ${o.highlighted?"bg-yellow-100":""}`}><td className="p-2 font-bold">{o.label}</td><td className="p-2 text-slate-600">{o.description?<RichText value={o.description}/>:"—"}</td>{(x.customColumns||[]).map(c=><td key={c.id} className="p-2 text-slate-600">{o.customValues?.[c.id]||"—"}</td>)}<td className="p-2 text-right">{qty}</td><td className="p-2 text-right">{cash(unit)}</td><td className="p-2 text-right font-bold">{cash(qty*unit)}</td></tr>})}</tbody></table></div>:<div key={i} className="overflow-hidden rounded-xl border border-slate-200"><table className="w-full text-left text-xs"><thead style={{background:color}} className="text-white"><tr><th className="p-2">{en?"Service":"Servicio"}</th><th className="p-2 text-right">{proposal.pricingType === "hourly"?(en?"Hours":"Horas"):(en?"Qty":"Cant.")}</th><th className="p-2 text-right">{en?"Unit price":"V. unitario"}</th>{proposal.pricingType==="hourly"&&<th className="p-2 text-right">{en?"Months":"Meses"}</th>}<th className="p-2 text-right">Total</th></tr></thead><tbody><tr><td className="p-2"><b>{x.name}</b>{x.description&&<div className="text-[10px] text-slate-500"><RichText value={x.description}/></div>}</td><td className="p-2 text-right">{x.quantity||1}</td><td className="p-2 text-right">{cash(x.unitPrice)}</td>{proposal.pricingType==="hourly"&&<td className="p-2 text-right">{x.months}</td>}<td className="p-2 text-right font-bold">{cash(itemTotal(x))}</td></tr></tbody></table></div>)}</div>
        {!hasPriceTables&&<div className="mt-3 rounded-xl bg-slate-50 p-3 text-right text-sm font-extrabold" style={{color}}>{en?"TOTAL INVESTMENT":"INVERSIÓN TOTAL"}: {cash(total)}</div>}
        {proposal.pricingType === "hourly" && <div className="mt-3 grid gap-2 sm:grid-cols-3">{Array.from({length:Math.max(...items.map(x=>Number(x.months)||1))},(_,i)=>i+1).map(month=><div key={month} className="rounded-lg border p-2 text-xs"><span className="text-slate-500">{en?`Month ${month}`:`Mes ${month}`}</span><b className="float-right">{cash(items.filter(x=>Number(x.months)>=month).reduce((s,x)=>s+Number(x.quantity)*Number(x.unitPrice),0))}</b></div>)}</div>}
      </DocSection>}
      {display==="both"&&<p className="mt-3 text-[10px] text-slate-500">{en?"Reference exchange rate":"TRM de referencia"}: 1 USD = {format(trm,"COP")} · {proposal.trmDate?new Date(proposal.trmDate).toLocaleDateString(en?"en-US":"es-CO"):""}</p>}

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

      {/* Paquetes heredados */}
      {!items.length && <DocSection color={color} title="Opciones de colaboración">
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
      </DocSection>}

      </div>{proposal.terms && <div className="break-before-page border-t-4 pt-8 print:mt-0" style={{borderColor:color}}><DocHeader branding={proposal.branding} title={en ? "Terms and conditions" : "Términos y condiciones"} subtitle={proposal.title}/><DocSection color={color} title={en?"Commercial conditions":"Condiciones comerciales"}><p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">{proposal.terms}</p><p className="mt-5 text-xs font-semibold text-slate-600">{en?`This proposal is valid for ${proposal.validityDays || 30} days.`:`Esta propuesta tiene una vigencia de ${proposal.validityDays || 30} días.`}</p></DocSection>
      {proposal.issuer && <div className="mt-10 border-t border-slate-200 pt-5"><div className="flex items-end justify-between gap-4"><div>{proposal.issuer.signatureDataUrl&&<img src={proposal.issuer.signatureDataUrl} alt="" className="mb-1 h-16 max-w-[190px] object-contain"/>}<div className="text-sm font-extrabold text-slate-900">{proposal.issuer.signerName || proposal.issuer.name}</div><div className="text-xs text-slate-500">{proposal.issuer.signerRole}</div></div><div className="text-right text-[10px] text-slate-500">{[proposal.issuer.legalName,proposal.issuer.taxId,proposal.issuer.email,proposal.issuer.phone,proposal.issuer.website].filter(Boolean).map((x,i)=><div key={i}>{x}</div>)}</div></div></div>}</div>}
    </DocShell>
  );
}
