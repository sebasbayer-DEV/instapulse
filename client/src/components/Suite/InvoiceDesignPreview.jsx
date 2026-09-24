import { tx } from "../../lib/i18n.js";

export default function InvoiceDesignPreview({ branding, profile, company }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h4 className="mb-4 font-semibold text-slate-900">{tx("Vista previa de marca", "Brand preview")}</h4>

      {/* Simulación de cuenta de cobro */}
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        {/* Encabezado */}
        <div className="flex items-start justify-between border-b-4 pb-4" style={{ borderColor: branding?.color || "#E8A33D" }}>
          <div className="flex items-center gap-4">
            {branding?.logoDataUrl ? (
              <img
                src={branding.logoDataUrl}
                alt="Logo"
                className="h-12 w-12 object-contain"
              />
            ) : (
              <div className="h-12 w-12 rounded bg-slate-100" />
            )}
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {branding?.agencyName || tx("Tu Agencia", "Your Agency")}
              </h2>
              <p className="text-xs text-slate-500">
                {profile?.legalName || tx("Nombre del emisor", "Issuer name")}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold text-slate-600">CUENTA DE COBRO</p>
            <p className="text-lg font-bold" style={{ color: branding?.color || "#E8A33D" }}>
              N° 001
            </p>
          </div>
        </div>

        {/* Contenido */}
        <div className="mt-6 grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs font-semibold text-slate-600">EMISOR</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {profile?.legalName || tx("Tu nombre", "Your name")}
            </p>
            <p className="text-xs text-slate-600">{profile?.docNumber || "---"}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-600">CLIENTE</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {company?.name || tx("Nombre del cliente", "Client name")}
            </p>
            <p className="text-xs text-slate-600">{company?.doc || "---"}</p>
          </div>
        </div>

        {/* Detalles */}
        <div className="mt-6 space-y-3 rounded-lg bg-slate-50 p-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Concepto:</span>
            <span className="font-medium text-slate-900">Servicios prestados</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Valor:</span>
            <span className="font-medium text-slate-900">$2.500.000 COP</span>
          </div>
          <div
            className="border-t-2 pt-3"
            style={{ borderColor: branding?.color || "#E8A33D" }}
          >
            <div className="flex justify-between">
              <span className="font-bold text-slate-900">TOTAL:</span>
              <span
                className="text-lg font-bold"
                style={{ color: branding?.color || "#E8A33D" }}
              >
                $2.500.000 COP
              </span>
            </div>
          </div>
        </div>

        {/* Firma */}
        <div className="mt-8 flex justify-between pt-6">
          <div>
            <p className="text-xs text-slate-600">Autorizado por:</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">
              {profile?.legalName || tx("Firma", "Signature")}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-600">Fecha: {new Date().toLocaleDateString("es-CO")}</p>
          </div>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        {tx("Esta es una vista previa de cómo se verá tu cuenta de cobro. El color principal y el logo se aplicarán automáticamente a todas las nuevas cuentas.", "This is a preview of how your invoice will look. The main color and logo will be applied automatically to all new invoices.")}
      </p>
    </div>
  );
}
