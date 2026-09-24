import { tx } from "../../../lib/i18n.js";

export default function Step1PersonalData({ data, setData }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {tx("Completa tu información personal. Estos datos aparecerán como emisor en tus cuentas de cobro.", "Fill in your personal information. This data will appear as the issuer on your invoices.")}
      </p>

      <div>
        <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Nombre completo", "Full name")}</label>
        <input
          type="text"
          value={data.name}
          onChange={(e) => setData({ ...data, name: e.target.value })}
          placeholder={tx("Ej: Juan Pérez", "e.g. John Smith")}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Tipo de documento", "Document type")}</label>
          <select
            value={data.docType}
            onChange={(e) => setData({ ...data, docType: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="CC">{tx("Cédula de Ciudadanía", "Citizenship ID (CC)")}</option>
            <option value="CE">{tx("Cédula de Extranjería", "Foreigner ID (CE)")}</option>
            <option value="NIT">NIT</option>
            <option value="PAS">{tx("Pasaporte", "Passport")}</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Número de documento", "Document number")}</label>
          <input
            type="text"
            value={data.docNumber}
            onChange={(e) => setData({ ...data, docNumber: e.target.value })}
            placeholder={tx("Ej: 1234567890", "e.g. 1234567890")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Ciudad", "City")}</label>
          <input
            type="text"
            value={data.city}
            onChange={(e) => setData({ ...data, city: e.target.value })}
            placeholder={tx("Ej: Bogotá", "e.g. Bogotá")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Teléfono", "Phone")}</label>
          <input
            type="tel"
            value={data.phone}
            onChange={(e) => setData({ ...data, phone: e.target.value })}
            placeholder={tx("Ej: +573001234567", "e.g. +573001234567")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Correo electrónico", "Email")}</label>
        <input
          type="email"
          value={data.email}
          onChange={(e) => setData({ ...data, email: e.target.value })}
          placeholder={tx("Ej: tu@correo.com", "e.g. you@email.com")}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
        />
      </div>

      <div className="border-t border-slate-200 pt-4">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={data.isThirdParty}
            onChange={(e) => setData({ ...data, isThirdParty: e.target.checked })}
            className="rounded border-slate-300"
          />
          <span className="text-sm font-semibold text-slate-900">{tx("¿A nombre de un tercero?", "On behalf of a third party?")}</span>
        </label>
        {data.isThirdParty && (
          <div className="mt-4 space-y-3 pl-6 border-l-2 border-slate-300">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Nombre del tercero", "Third party name")}</label>
              <input
                type="text"
                value={data.thirdPartyName}
                onChange={(e) => setData({ ...data, thirdPartyName: e.target.value })}
                placeholder={tx("Ej: María García", "e.g. Jane Doe")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-1">{tx("Documento del tercero", "Third party document")}</label>
              <input
                type="text"
                value={data.thirdPartyDoc}
                onChange={(e) => setData({ ...data, thirdPartyDoc: e.target.value })}
                placeholder={tx("Ej: 9876543210", "e.g. 9876543210")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
