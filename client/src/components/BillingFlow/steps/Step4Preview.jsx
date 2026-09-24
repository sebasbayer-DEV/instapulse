import { tx } from "../../../lib/i18n.js";

function Row({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="w-32 shrink-0 font-semibold text-slate-500">{label}</span>
      <span className="text-slate-900">{value}</span>
    </div>
  );
}

const fmtNum = (n) => {
  if (!n) return "0";
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

export default function Step4Preview({ data, companyName, companyNit }) {
  const today = new Date().toLocaleDateString("es-CO", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const displayName = data.isThirdParty ? data.thirdPartyName : data.name;
  const displayDoc = data.isThirdParty ? data.thirdPartyDoc : data.docNumber;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {tx("Esta es una vista previa de cómo se verá tu cuenta de cobro cuando la envíes. Puedes volver atrás si necesitas hacer cambios.", "This is a preview of how your invoice will look when you send it. You can go back if you need to make changes.")}
      </p>

      {/* Simulación de cuenta de cobro real */}
      <div className="rounded-lg border-2 border-slate-200 bg-white p-8">
        {/* Header */}
        <div className="mb-8 border-b-2 border-slate-200 pb-6">
          <div className="flex justify-between items-start mb-2">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Cuenta de cobro</p>
            <p className="text-xs text-slate-500">{today}</p>
          </div>
          <p className="text-2xl font-bold text-slate-900">{companyName}</p>
          {companyNit && <p className="text-xs text-slate-600 mt-1">NIT: {companyNit}</p>}
        </div>

        {/* Cliente y acreedor */}
        <div className="mt-8 text-center">
          <div className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4">Debe a</div>
          <div className="text-xl font-bold text-slate-900">{displayName.toUpperCase()}</div>
          <div className="text-sm text-slate-600 mt-1">
            {data.docType} {displayDoc}
          </div>
          {data.city && <div className="text-sm text-slate-600">{data.city}</div>}
        </div>

        {/* Monto */}
        <div className="mt-8 rounded-lg border-2 border-slate-300 p-4 text-center bg-slate-50">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-500">La suma de</div>
          <div className="text-2xl font-bold text-slate-900 mt-2">$ {fmtNum(data.valor)} COP</div>
        </div>

        {/* Concepto */}
        <div className="mt-6">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">Por concepto de</div>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{data.concepto}</p>
        </div>

        {/* Datos bancarios */}
        <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Datos para el pago</div>
          <Row label="Banco" value={data.banco} />
          <Row label="Tipo de cuenta" value={data.tipoCuenta === "corriente" ? "Corriente" : "Ahorros"} />
          <Row label="Número de cuenta" value={data.numeroCuenta} />
          <Row label="Titular" value={displayName} />
        </div>

        {/* Firma */}
        <div className="mt-8">
          {data.signature && (
            <div className="mb-3">
              <img src={data.signature} alt="Firma" className="h-16 object-contain" />
            </div>
          )}
          <div className="w-56 border-t-2 border-slate-900 pt-2">
            <div className="text-sm font-bold text-slate-900">{displayName}</div>
            <div className="text-xs text-slate-600">{data.docType} {displayDoc}</div>
            {data.phone && <div className="text-xs text-slate-600">Tel: {data.phone}</div>}
            {data.email && <div className="text-xs text-slate-600">{data.email}</div>}
          </div>
        </div>

        {/* Documentos adjuntos */}
        <div className="mt-8 pt-6 border-t border-slate-200">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">Documentos adjuntos</p>
          <ul className="text-xs text-slate-600 space-y-1">
            {data.cedula && <li>✓ Cédula de identidad</li>}
            {data.rut && <li>✓ RUT</li>}
            {data.certificadoBancario && <li>✓ Certificado bancario</li>}
            {data.seguridadSocial && <li>✓ Seguridad social</li>}
            {data.omitirSeguridadSocial && !data.seguridadSocial && (
              <li className="text-slate-500">• Seguridad social omitida</li>
            )}
          </ul>
        </div>

        {/* Declaración juramentada */}
        <div className="mt-8 pt-6 border-t border-slate-200 text-[11px] leading-relaxed text-slate-600 text-justify">
          <p className="font-semibold text-slate-900 mb-2">DECLARACIÓN JURAMENTADA</p>
          <p>
            Declaro bajo la gravedad de juramento que no estoy obligado(a) a facturar electrónicamente, de conformidad
            con el artículo 1.6.1.4.2 del Decreto 1625 de 2016 y demás normas concordantes, por cuanto no cumplo los
            requisitos establecidos para ser responsable de IVA ni pertenezco al régimen de facturación electrónica.
          </p>
        </div>

        <p className="mt-6 text-center text-[10px] italic text-slate-400">
          Este documento es una plantilla de apoyo y no constituye asesoría contable ni tributaria.
        </p>
      </div>

      <p className="text-xs text-slate-500 text-center">
        {tx("En el siguiente paso crearás tu cuenta. Luego podrás definir el monto y enviar esta cuenta de cobro.", "In the next step you will create your account. Then you can set the amount and send this invoice.")}
      </p>
    </div>
  );
}
