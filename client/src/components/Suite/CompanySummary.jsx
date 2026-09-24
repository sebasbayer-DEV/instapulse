import { Building2, CheckCircle2, TrendingUp, AlertCircle } from "lucide-react";
import CompanyCard from "./CompanyCard.jsx";
import { fmtNum } from "../../lib/money.js";
import { tx } from "../../lib/i18n.js";

export default function CompanySummary({ companies, invoices }) {
  const totalEmpresas = companies.length;
  
  const allInvoices = invoices || [];
  const activas = companies.filter((c) => {
    const ci = allInvoices.filter((i) => i.companyId === c.id);
    return ci.some((i) => i.status !== "pagada");
  }).length;
  
  const porCobrar = allInvoices
    .filter((i) => i.status !== "pagada")
    .reduce((s, i) => s + i.amount, 0);
  
  const vencidas = allInvoices.filter((i) => i.status === "vencida").length;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CompanyCard
        icon={Building2}
        label={tx("Total registradas", "Total registered")}
        value={totalEmpresas}
        color="slate"
      />
      <CompanyCard
        icon={CheckCircle2}
        label={tx("Cuentas activas", "Active accounts")}
        value={activas}
        color="accent"
      />
      <CompanyCard
        icon={TrendingUp}
        label={tx("Por cobrar", "Outstanding")}
        value={`$${fmtNum(porCobrar)}`}
        unit="COP"
        color="sana"
      />
      <CompanyCard
        icon={AlertCircle}
        label={tx("Vencidas", "Overdue")}
        value={vencidas}
        color="quemada"
      />
    </div>
  );
}
