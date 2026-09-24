// Documento de propuesta / cotizacion — vista web + imprimible + link
// publico con boton "Aceptar propuesta" (onAccept solo llega en modo publico).
import { useState } from "react";
import { CheckCircle2, Users, TrendingUp, Radar, Sparkles } from "lucide-react";
import DocShell, { DocHeader, DocSection } from "./DocShell.jsx";
import { fmtNum, fmtCOP, itemTotal, proposalTotals } from "../../lib/money.js";
import { getLang } from "../../lib/i18n.js";

const fmtDate = (iso, en) => (iso ? new Date(iso).toLocaleDateString(en ? "en-US" : "es-CO", { day: "2-digit", month: "short", year: "numeric" }) : "-");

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
  const parts=String(value||"").split(/(\*\*[^*]+\*\*)/g);
  return <span className={`whitespace-pre-line ${className}`}>{parts.map((part,i)=>part.startsWith("**")&&part.endsWith("**")?<strong key={i}>{part.slice(2,-2)}</strong>:part)}</span>;
}

export default function ProposalView({ proposal, onAccept }) {
  const color = proposal.branding?.color || "#202124";
  const m = proposal.metricsSnapshot;
  const [accepting, setAccepting] = useState(null); // nombre del paquete en proceso
  const [accepted, setAccepted] = useState(proposal.status === "aceptada" ? proposal.acceptedPackage : null);
  // El documento sigue el idioma elegido para la propuesta; si no tiene uno, el de la interfaz.
  const en = proposal.language ? proposal.language === "en" : getLang() === "en";
  const trm = Number(proposal.trm) || 1;
  const display = proposal.currencyDisplay || "cop";
  const primary = proposal.primaryCurrency || "COP";
  const format = (n, currency) => new Intl.NumberFormat(en ? "en-US" : "es-CO", { style: "currency", currency, maximumFractionDigits: currency === "COP" ? 0 : 2 }).format(Number(n) || 0);
  const cash = (cop) => { const copText=format(cop,"COP"), usdText=format(Number(cop)/trm,"USD"); if(display==="cop")return copText;if(display==="usd")return usdText;return primary==="USD"?`${usdText} · ${copText}`:`${copText} · ${usdText}`; };
  const items = proposal.items || [];
  // Subtotal/descuento/IVA/total salen de proposalTotals para que el documento
  // y el panel de resumen del editor digan siempre el mismo numero.
  const totals = proposalTotals(proposal);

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
    <DocShell branding={proposal.branding} hideWatermark={proposal.hideWatermark} fontFamily={proposal.issuer?.fontFamily}>
      <div className="flex min-h-[820px] flex-col">
      {/* Portada de la empresa emisora, si configuro una. */}
      {proposal.issuer?.coverImageDataUrl && <img src={proposal.issuer.coverImageDataUrl} alt="" className="mb-6 h-36 w-full rounded-lg object-cover" />}
      <DocHeader branding={proposal.branding} title={proposal.title || (en ? "Commercial proposal" : "Propuesta comercial")} subtitle={fmtDate(proposal.createdAt, en)} />

      <div className="mt-8">
        <div className="text-xs font-bold uppercase tracking-widest text-slate-500">{en ? "Prepared for" : "Preparada para"}</div>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{proposal.client || "—"}</h1>
        {proposal.clientData && <p className="mt-1 text-xs text-slate-500">{[proposal.clientData.contactName, proposal.clientData.taxId, proposal.clientData.email, proposal.clientData.city].filter(Boolean).join(" · ")}</p>}
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{proposal.intro}</p>
      </div><div className="mt-auto pt-12 text-xs text-slate-500">{proposal.issuer?.name}{proposal.issuer?.website?` · ${proposal.issuer.website}`:""}</div></div>

      <div className="break-before-page border-t-4 pt-8 print:mt-0" style={{borderColor:color}}><DocHeader branding={proposal.branding} title={en?"Commercial offer":"Oferta comercial"} subtitle={proposal.client} />

      {items.length > 0 && <DocSection color={color} title={proposal.pricingType === "hourly" ? (en ? "Team, hours and monthly budget" : "Equipo, horas y presupuesto mensual") : (en ? "Scope and investment" : "Alcance e inversión")}>
        <div className="space-y-4">{items.map((x,i)=>{
          // Seccion sin tabla: texto y, si tiene precio propio, el valor a la
          // derecha. Sin precio (0) se comporta como antes: solo texto.
          if(!x.priceOptions?.length){const solo=itemTotal(x,proposal.pricingType);return <div key={i} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3"><div className="min-w-0"><h3 className="text-sm font-extrabold" style={{color}}>{x.name}</h3>{x.description&&<p className="mt-1 text-xs text-slate-600"><RichText value={x.description}/></p>}</div>{solo>0&&<div className="shrink-0 text-right text-sm font-extrabold" style={{color}}>{cash(solo)}</div>}</div>;}
          const showDescription=x.priceOptions.some(o=>String(o.description||"").trim());
          const showUnitPrice=x.priceOptions.some(o=>(Number(o.quantity)||1)!==1);
          return <div key={i} className="overflow-hidden rounded-xl border border-slate-200"><div className="p-3"><h3 className="text-sm font-extrabold" style={{color}}>{x.name}</h3>{x.description&&<p className="mt-1 text-xs leading-relaxed text-slate-600"><RichText value={x.description}/></p>}</div><table className="w-full table-fixed text-left text-[11px]"><thead style={{background:color}} className="text-white"><tr><th className="w-auto p-2">{en?"Service":"Servicio"}</th>{showDescription&&<th className="w-[38%] p-2">{en?"Description":"Descripción"}</th>}<th className="w-12 p-2 text-right">{en?"Qty":"Cant."}</th>{showUnitPrice&&<th className="w-28 p-2 text-right">{en?"Unit price":"V. unitario"}</th>}<th className="w-28 p-2 text-right">{showUnitPrice?"Total":(en?"Price":"Precio")}</th></tr></thead><tbody>{x.priceOptions.map((o,j)=>{const qty=Number(o.quantity)||1;const unit=Number(o.unitPrice??o.priceCop)||0;return <tr key={j} className="break-inside-avoid border-t border-slate-200"><td className="break-words p-2 font-bold">{o.label}</td>{showDescription&&<td className="break-words p-2 text-slate-600">{o.description?<RichText value={o.description}/>:""}</td>}<td className="p-2 text-right">{qty}</td>{showUnitPrice&&<td className="p-2 text-right">{cash(unit)}</td>}<td className="p-2 text-right font-bold">{cash(qty*unit)}</td></tr>})}</tbody></table></div>;
        })}</div>
        <div className="mt-4 ml-auto max-w-xs rounded-xl bg-slate-50 p-3 text-xs">
          <div className="flex justify-between py-0.5"><span className="text-slate-600">Subtotal</span><span className="font-semibold">{cash(totals.subtotal)}</span></div>
          {totals.discount > 0 && <div className="flex justify-between py-0.5"><span className="text-slate-600">{en ? "Discount" : "Descuento"} ({totals.discountPercent}%)</span><span className="font-semibold">− {cash(totals.discount)}</span></div>}
          {totals.taxRate > 0 && <div className="flex justify-between py-0.5"><span className="text-slate-600">{en ? "Tax" : "IVA"} ({totals.taxRate}%)</span><span className="font-semibold">{cash(totals.tax)}</span></div>}
          <div className="mt-1.5 flex justify-between border-t border-slate-200 pt-1.5 text-sm font-extrabold" style={{ color }}><span>{en ? "TOTAL" : "TOTAL"}</span><span>{cash(totals.total)}</span></div>
        </div>
        {proposal.pricingType === "hourly" && <div className="mt-3 grid gap-2 sm:grid-cols-3">{Array.from({length:Math.max(...items.map(x=>Number(x.months)||1))},(_,i)=>i+1).map(month=><div key={month} className="rounded-lg border p-2 text-xs"><span className="text-slate-500">{en?`Month ${month}`:`Mes ${month}`}</span><b className="float-right">{cash(items.filter(x=>Number(x.months)>=month).reduce((s,x)=>s+Number(x.quantity)*Number(x.unitPrice),0))}</b></div>)}</div>}
      </DocSection>}
      {display==="both"&&<p className="mt-3 text-[10px] text-slate-500">{en?"Reference exchange rate":"TRM de referencia"}: 1 USD = {format(trm,"COP")} · {proposal.trmDate?new Date(proposal.trmDate).toLocaleDateString(en?"en-US":"es-CO"):""}</p>}

      {/* Por que trabajar conmigo: metricas reales de la cuenta */}
      {m && (
        <DocSection color={color} title={en ? "Why work with me?" : "¿Por qué trabajar conmigo?"}>
          <p className="mb-3 text-xs text-slate-500">
            {en ? <>Real numbers from <b>@{m.username}</b>, pulled straight from Instagram — not promises.</> : <>Números reales de <b>@{m.username}</b>, tomados directamente de Instagram — no promesas.</>}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <MetricPill icon={Users} label={en ? "Followers" : "Seguidores"} value={fmtNum(m.followersCount)} />
            <MetricPill icon={TrendingUp} label={m.erBadge ? (en ? `Engagement — ${m.erBadge} for its range` : `Engagement — ${m.erBadge} para su rango`) : (en ? "Average engagement" : "Engagement promedio")} value={`${m.avgER ?? "-"}%`} />
            <MetricPill icon={Radar} label={en ? "Average reach per post" : "Alcance promedio por publicación"} value={fmtNum(m.avgReach)} />
            <MetricPill icon={Sparkles} label={en ? "Strongest format" : "Formato más fuerte"} value={m.bestFormat || "-"} />
          </div>
        </DocSection>
      )}

      {/* Paquetes heredados */}
      {!items.length && <DocSection color={color} title={en ? "Collaboration options" : "Opciones de colaboración"}>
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
                    {en ? "Recommended" : "Recomendado"}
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
                    {isAccepted ? (en ? "✓ Proposal accepted" : "✓ Propuesta aceptada") : accepting === pkg.name ? (en ? "Accepting…" : "Aceptando…") : (en ? "Accept this option" : "Aceptar esta opción")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {accepted && (
          <p className="mt-3 rounded-lg bg-sana/10 p-3 text-center text-xs font-semibold text-sana">
            {en
              ? <>Thank you! Your acceptance was recorded{accepted !== true ? ` (package: ${accepted})` : ""}. The creator will get in touch to coordinate next steps.</>
              : <>¡Gracias! La aceptación fue registrada{accepted !== true ? ` (paquete: ${accepted})` : ""}. El creador se pondrá en contacto para coordinar los siguientes pasos.</>}
          </p>
        )}
      </DocSection>}

      </div>{(proposal.terms || proposal.paymentPlan?.milestones?.length) && <div className="break-before-page border-t-4 pt-8 print:mt-0" style={{borderColor:color}}><DocHeader branding={proposal.branding} title={en ? "Terms and conditions" : "Términos y condiciones"} subtitle={proposal.title}/><DocSection color={color} title={en?"Commercial conditions":"Condiciones comerciales"}>{proposal.terms&&<p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">{proposal.terms}</p>}
        {/* Hitos de pago: van en el documento porque son parte de lo que el cliente acepta. */}
        {!!proposal.paymentPlan?.milestones?.length&&<div className="mt-5"><h3 className="text-xs font-extrabold uppercase tracking-wide" style={{color}}>{en?"Payment schedule":"Forma de pago"}</h3><table className="mt-2 w-full text-left text-[11px]"><tbody>{proposal.paymentPlan.milestones.map((m,i)=><tr key={i} className="border-t border-slate-200"><td className="p-1.5 text-slate-600">{m.label}</td><td className="p-1.5 text-right font-bold">{m.percent}%</td><td className="w-28 p-1.5 text-right font-bold">{cash(totals.total*(Number(m.percent)||0)/100)}</td></tr>)}</tbody></table></div>}
        <p className="mt-5 text-xs font-semibold text-slate-600">{en?`This proposal is valid for ${proposal.validityDays || 30} days.`:`Esta propuesta tiene una vigencia de ${proposal.validityDays || 30} días.`}{proposal.startDate?(en?` Estimated start: ${new Date(proposal.startDate).toLocaleDateString("en-US")}.`:` Inicio estimado: ${new Date(proposal.startDate).toLocaleDateString("es-CO")}.`):""}{proposal.durationMonths?(en?` Estimated duration: ${proposal.durationMonths} months.`:` Duración estimada: ${proposal.durationMonths} meses.`):""}</p></DocSection>
      {/* Cierre de la empresa emisora, antes de la firma. */}
      {proposal.issuer?.closingText && <p className="mt-8 whitespace-pre-line text-xs leading-relaxed text-slate-600">{proposal.issuer.closingText}</p>}
      {proposal.issuer && <div className="mt-10 border-t border-slate-200 pt-5"><div className="flex items-end justify-between gap-4"><div>{proposal.issuer.signatureDataUrl&&<img src={proposal.issuer.signatureDataUrl} alt="" className="mb-1 h-16 max-w-[190px] object-contain"/>}<div className="text-sm font-extrabold text-slate-900">{proposal.issuer.signerName || proposal.issuer.name}</div><div className="text-xs text-slate-500">{proposal.issuer.signerRole}</div></div><div className="text-right text-[10px] text-slate-500">{[proposal.issuer.legalName,proposal.issuer.taxId,proposal.issuer.email,proposal.issuer.phone,proposal.issuer.website].filter(Boolean).map((x,i)=><div key={i}>{x}</div>)}</div></div></div>}</div>}
    </DocShell>
  );
}
