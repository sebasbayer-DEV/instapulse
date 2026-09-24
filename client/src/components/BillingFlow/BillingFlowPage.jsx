import { useEffect, useState } from "react";
import { getBillingCompanyByToken } from "../../lib/suiteApi.js";
import BillingFlowWizard from "./BillingFlowWizard.jsx";
import { tx } from "../../lib/i18n.js";

export default function BillingFlowPage({ token }) {
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getBillingCompanyByToken(token);
        if (!data) {
          setError(tx("No se encontró la empresa. El enlace puede haber expirado.", "Company not found. The link may have expired."));
        } else {
          setCompany(data);
        }
      } catch (e) {
        setError(e.message || tx("Error al cargar la información de la empresa.", "Error loading company information."));
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center">
          <div className="mb-4 h-12 w-12 mx-auto bg-accent rounded-full animate-pulse"></div>
          <p className="text-slate-600">{tx("Cargando...", "Loading...")}</p>
        </div>
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm text-center">
          <h1 className="text-lg font-bold text-slate-900 mb-2">⚠️ Error</h1>
          <p className="text-slate-600 mb-4">{error || tx("No se encontró la información requerida.", "The required information was not found.")}</p>
          <a
            href="/"
            className="inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
          >
            {tx("Volver al inicio", "Back to home")}
          </a>
        </div>
      </div>
    );
  }

  return (
    <BillingFlowWizard
      companyName={company.name}
      companyNit={company.nit}
      companyLogo={company.logo}
      token={token}
    />
  );
}
