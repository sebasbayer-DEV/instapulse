import { TrendingUp, AlertCircle, CheckCircle2 } from "lucide-react";
import { fmtNum } from "../../lib/money.js";

export default function CompanyInvoiceSummary({ invoices }) {
  const total = invoices.reduce((s, i) => s + i.amount, 0);
  const cobrado = invoices.filter((i) => i.status === "pagada").reduce((s, i) => s + i.amount, 0);
  const porCobrar = invoices.filter((i) => i.status !== "pagada").reduce((s, i) => s + i.amount, 0);
  const vencidas = invoices.filter((i) => i.status === "vencida").length;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-lg border border-sana/20 bg-sana/5 p-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={16} className="text-sana" />
          <p className="text-xs font-semibold text-slate-600">COBRADO</p>
        </div>
        <p className="mt-2 text-2xl font-bold text-slate-900">${fmtNum(cobrado)}</p>
        <p className="mt-1 text-[11px] text-slate-500">
          {invoices.filter((i) => i.status === "pagada").length} factura{invoices.filter((i) => i.status === "pagada").length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="rounded-lg border border-accent/20 bg-accent/5 p-4">
        <div className="flex items-center gap-2">
          <TrendingUp size={16} className="text-accent-light" />
          <p className="text-xs font-semibold text-slate-600">POR COBRAR</p>
        </div>
        <p className="mt-2 text-2xl font-bold text-slate-900">${fmtNum(porCobrar)}</p>
        <p className="mt-1 text-[11px] text-slate-500">
          {invoices.filter((i) => i.status !== "pagada").length} factura{invoices.filter((i) => i.status !== "pagada").length === 1 ? "" : "s"}
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <p className="text-xs font-semibold text-slate-600">TOTAL FACTURADO</p>
        </div>
        <p className="mt-2 text-2xl font-bold text-slate-900">${fmtNum(total)}</p>
        <p className="mt-1 text-[11px] text-slate-500">
          {vencidas > 0 && <span className="text-quemada font-semibold">{vencidas} vencida{vencidas === 1 ? "" : "s"}</span>}
          {vencidas === 0 && <span>Sin deuda vencida</span>}
        </p>
      </div>
    </div>
  );
}
