// Documento de la cuenta de cobro (Colombia) — vista web + imprimible a PDF.
import DocShell, { DocHeader } from "./DocShell.jsx";
import { fmtNum } from "../../lib/money.js";

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" }) : null);

function Row({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="w-36 shrink-0 font-semibold text-slate-500">{label}</span>
      <span className="text-slate-900">{value}</span>
    </div>
  );
}

export default function InvoiceView({ invoice }) {
  const color = invoice.branding?.color || "#202124";
  const issuer = invoice.issuer || {};
  const retencionValor = invoice.options?.retencion ? Math.round((invoice.amount * invoice.options.retencionPct) / 100) : 0;

  return (
    <DocShell branding={invoice.branding} hideWatermark={invoice.hideWatermark}>
      <DocHeader
        branding={invoice.branding}
        title={`CUENTA DE COBRO N° ${String(invoice.number).padStart(3, "0")}`}
        subtitle={fmtDate(invoice.createdAt)}
      />

      {/* Cliente (quien debe) */}
      <div className="mt-8 text-center">
        <div className="text-lg font-extrabold uppercase tracking-wide text-slate-900">{invoice.client?.name || "—"}</div>
        {invoice.client?.doc && <div className="text-sm text-slate-600">{invoice.client.doc}</div>}
        {invoice.client?.city && <div className="text-sm text-slate-600">{invoice.client.city}</div>}
        <div className="mt-4 text-sm font-bold uppercase tracking-widest" style={{ color }}>Debe a</div>
        <div className="mt-1 text-lg font-extrabold uppercase tracking-wide text-slate-900">{issuer.legalName || "—"}</div>
        <div className="text-sm text-slate-600">
          {issuer.docType} {issuer.docNumber}
        </div>
      </div>

      {/* Valor */}
      <div className="mt-8 rounded-2xl border-2 p-5 text-center" style={{ borderColor: color }}>
        <div className="text-xs font-bold uppercase tracking-widest text-slate-500">La suma de</div>
        <div className="mt-1 text-3xl font-extrabold text-slate-900">${fmtNum(invoice.amount)} COP</div>
        <div className="mt-1 text-sm italic text-slate-600">({invoice.amountInWords})</div>
      </div>

      {/* Concepto */}
      <div className="mt-6">
        <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Por concepto de</div>
        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-800">{invoice.concept || "—"}</p>
        {invoice.dueDate && (
          <p className="mt-2 text-sm text-slate-600">
            Fecha límite de pago: <b className="text-slate-900">{fmtDate(invoice.dueDate)}</b>
          </p>
        )}
      </div>

      {/* Retencion informativa */}
      {invoice.options?.retencion && (
        <div className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
          <b className="text-slate-800">Retención en la fuente ({invoice.options.retencionPct}%):</b> ${fmtNum(retencionValor)} COP — cálculo
          informativo a cargo del pagador según la normativa vigente. Valor neto estimado a recibir: <b className="text-slate-800">${fmtNum(invoice.amount - retencionValor)} COP</b>.
        </div>
      )}

      {/* Datos bancarios */}
      <div className="mt-6 rounded-xl border border-slate-200 p-4">
        <div className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">Datos para el pago</div>
        <Row label="Banco" value={issuer.bank?.name} />
        <Row label="Tipo de cuenta" value={issuer.bank?.accountType === "corriente" ? "Corriente" : "Ahorros"} />
        <Row label="Número de cuenta" value={issuer.bank?.accountNumber} />
        <Row label="Titular" value={issuer.legalName} />
      </div>

      {/* Declaracion juramentada */}
      {invoice.options?.juramentada && (
        <p className="mt-6 text-justify text-[11px] leading-relaxed text-slate-500">{invoice.options.juramentadaText}</p>
      )}

      {/* Firma */}
      <div className="mt-12">
        {issuer.signatureDataUrl && (
          <div className="mb-2">
            <img src={issuer.signatureDataUrl} alt="Firma" className="h-16 object-contain" />
          </div>
        )}
        <div className="w-64 border-t-2 border-slate-800 pt-1.5">
          <div className="text-sm font-bold text-slate-900">{issuer.legalName}</div>
          <div className="text-xs text-slate-600">{issuer.docType} {issuer.docNumber}</div>
          {issuer.phone && <div className="text-xs text-slate-600">Tel: {issuer.phone}</div>}
          {issuer.email && <div className="text-xs text-slate-600">{issuer.email}</div>}
          {(issuer.address || issuer.city) && <div className="text-xs text-slate-600">{[issuer.address, issuer.city].filter(Boolean).join(", ")}</div>}
        </div>
      </div>

      <p className="mt-8 text-center text-[10px] italic text-slate-400">
        Este documento es una plantilla de apoyo y no constituye asesoría contable ni tributaria.
      </p>
    </DocShell>
  );
}
