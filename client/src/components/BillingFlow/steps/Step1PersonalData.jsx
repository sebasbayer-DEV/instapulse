export default function Step1PersonalData({ data, setData }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Completa tu información personal. Estos datos aparecerán como emisor en tus cuentas de cobro.
      </p>

      <div>
        <label className="block text-sm font-semibold text-slate-900 mb-1">Nombre completo</label>
        <input
          type="text"
          value={data.name}
          onChange={(e) => setData({ ...data, name: e.target.value })}
          placeholder="Ej: Juan Pérez"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-1">Tipo de documento</label>
          <select
            value={data.docType}
            onChange={(e) => setData({ ...data, docType: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="CC">Cédula de Ciudadanía</option>
            <option value="CE">Cédula de Extranjería</option>
            <option value="NIT">NIT</option>
            <option value="PAS">Pasaporte</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-1">Número de documento</label>
          <input
            type="text"
            value={data.docNumber}
            onChange={(e) => setData({ ...data, docNumber: e.target.value })}
            placeholder="Ej: 1234567890"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-1">Ciudad</label>
          <input
            type="text"
            value={data.city}
            onChange={(e) => setData({ ...data, city: e.target.value })}
            placeholder="Ej: Bogotá"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-1">Teléfono</label>
          <input
            type="tel"
            value={data.phone}
            onChange={(e) => setData({ ...data, phone: e.target.value })}
            placeholder="Ej: +573001234567"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-semibold text-slate-900 mb-1">Correo electrónico</label>
        <input
          type="email"
          value={data.email}
          onChange={(e) => setData({ ...data, email: e.target.value })}
          placeholder="Ej: tu@correo.com"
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
          <span className="text-sm font-semibold text-slate-900">¿A nombre de un tercero?</span>
        </label>
        {data.isThirdParty && (
          <div className="mt-4 space-y-3 pl-6 border-l-2 border-slate-300">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-1">Nombre del tercero</label>
              <input
                type="text"
                value={data.thirdPartyName}
                onChange={(e) => setData({ ...data, thirdPartyName: e.target.value })}
                placeholder="Ej: María García"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-1">Documento del tercero</label>
              <input
                type="text"
                value={data.thirdPartyDoc}
                onChange={(e) => setData({ ...data, thirdPartyDoc: e.target.value })}
                placeholder="Ej: 9876543210"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
