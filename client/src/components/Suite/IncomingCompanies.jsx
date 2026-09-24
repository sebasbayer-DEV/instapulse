import { useState } from "react";
import { Plus, Link2, Check, Trash2, Edit2, X, Loader2 } from "lucide-react";
import { getBillingCompanies, createBillingCompany, updateBillingCompany, deleteBillingCompany } from "../../lib/suiteApi.js";
import { appUrl } from "../../lib/basePath.js";
import { tx } from "../../lib/i18n.js";

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error(tx("No se pudo leer el archivo.", "Could not read the file.")));
    r.readAsDataURL(file);
  });

export default function IncomingCompanies() {
  const [companies, setCompanies] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [copied, setCopied] = useState(null);

  // Cargar empresas al montar
  useState(() => {
    getBillingCompanies()
      .then(setCompanies)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 size={22} className="animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="flex items-start justify-between gap-2 rounded-lg bg-quemada/10 px-3 py-2 text-sm text-quemada">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)}>
            <X size={14} />
          </button>
        </p>
      )}

      {/* Encabezado + botón nuevo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{tx("Empresas proveedoras", "Vendor companies")}</h3>
          <p className="text-sm text-slate-600">
            {tx("Crea empresas y comparte un link para que sus empleados/representantes envíen cuentas de cobro.", "Create companies and share a link so their employees/representatives can send invoices.")}
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
        >
          <Plus size={15} /> {tx("Nueva empresa", "New company")}
        </button>
      </div>

      {/* Formulario */}
      {showForm && <CompanyForm onCreated={(c) => {
        setCompanies([c, ...companies]);
        setShowForm(false);
      }} onError={setError} />}

      {/* Lista */}
      {companies && companies.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <div className="text-3xl">🏢</div>
          <p className="mt-2 text-sm font-semibold text-slate-600">{tx("No hay empresas aún", "No companies yet")}</p>
          <p className="text-xs text-slate-500">
            {tx("Crea tu primera empresa para generar un link que puedas compartir.", "Create your first company to generate a link you can share.")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {companies?.map((c) => (
            <CompanyCard
              key={c.id}
              company={c}
              onCopied={(id) => {
                setCopied(id);
                setTimeout(() => setCopied(null), 2000);
              }}
              copied={copied === c.id}
              onDelete={(id) => setCompanies(companies.filter((x) => x.id !== id))}
              onError={setError}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CompanyForm({ onCreated, onError }) {
  const [f, setF] = useState({ name: "", nit: "", logoDataUrl: null });
  const [busy, setBusy] = useState(false);

  const handleLogoFile = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      if (dataUrl.length > 500_000) {
        onError(tx("Logo muy grande (máx. 500KB)", "Logo too large (max. 500KB)"));
        return;
      }
      setF({ ...f, logoDataUrl: dataUrl });
    } catch (e) {
      onError(e.message);
    }
  };

  const submit = async () => {
    if (!f.name.trim()) {
      onError(tx("El nombre es requerido.", "Name is required."));
      return;
    }
    setBusy(true);
    try {
      const company = await createBillingCompany(f);
      onCreated(company);
      setF({ name: "", nit: "", logoDataUrl: null });
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h4 className="text-sm font-bold text-slate-900 mb-3">{tx("Nueva empresa", "New company")}</h4>
      <div className="space-y-3">
        <input
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
          placeholder={tx("Nombre de la empresa", "Company name")}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm"
        />
        <input
          value={f.nit}
          onChange={(e) => setF({ ...f, nit: e.target.value })}
          placeholder={tx("NIT (opcional)", "NIT (optional)")}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm"
        />

        {/* Logo */}
        <label className="block text-xs font-semibold text-slate-600 mb-1">{tx("Logo (opcional)", "Logo (optional)")}</label>
        {f.logoDataUrl ? (
          <div className="flex items-center gap-2">
            <img src={f.logoDataUrl} alt="Logo" className="h-10 w-10 rounded object-cover" />
            <button
              onClick={() => setF({ ...f, logoDataUrl: null })}
              className="text-xs text-slate-500 hover:text-quemada"
            >
              {tx("Quitar", "Remove")}
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 py-6 text-center hover:border-accent/40">
            <span className="text-xs font-semibold text-accent-light">{tx("+ Subir logo", "+ Upload logo")}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleLogoFile(e.target.files?.[0])}
            />
          </label>
        )}

        <div className="flex gap-2 pt-2">
          <button
            onClick={submit}
            disabled={busy || !f.name.trim()}
            className="flex-1 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
          >
            {busy ? tx("Creando...", "Creating...") : tx("Crear empresa", "Create company")}
          </button>
        </div>
      </div>
    </div>
  );
}

function CompanyCard({ company, onCopied, copied, onDelete, onError }) {
  const [busy, setBusy] = useState(false);
  const linkUrl = company.token ? appUrl(`/send?company=${company.token}`) : "";

  const copyLink = () => {
    navigator.clipboard?.writeText(linkUrl);
    onCopied(company.id);
  };

  const handleDelete = async () => {
    if (!window.confirm(tx(`¿Eliminar "${company.name}"?`, `Delete "${company.name}"?`))) return;
    setBusy(true);
    try {
      await deleteBillingCompany(company.id);
      onDelete(company.id);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        {company.logoDataUrl && (
          <img src={company.logoDataUrl} alt={company.name} className="h-12 w-12 rounded object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-slate-900">{company.name}</h4>
          {company.nit && <p className="text-xs text-slate-500">{company.nit}</p>}
        </div>
      </div>

      {/* Link */}
      <div className="mt-3 flex gap-2">
        <code className="flex-1 min-w-0 truncate rounded-lg bg-slate-100 px-2 py-1.5 text-[10px] text-slate-700">
          {linkUrl}
        </code>
        <button
          onClick={copyLink}
          className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
        >
          {copied ? <Check size={12} /> : <Link2 size={12} />}
          {copied ? tx("Copiado", "Copied") : tx("Copiar", "Copy")}
        </button>
      </div>

      {/* Acciones */}
      <button
        onClick={handleDelete}
        disabled={busy}
        className="mt-2 w-full rounded-lg border border-quemada/30 py-1.5 text-xs font-semibold text-quemada hover:bg-quemada/10 disabled:opacity-40"
      >
        <Trash2 size={12} className="inline mr-1" /> {tx("Eliminar", "Delete")}
      </button>
    </div>
  );
}
