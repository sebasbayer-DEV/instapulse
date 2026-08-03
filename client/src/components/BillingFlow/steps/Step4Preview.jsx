export default function Step4Preview({ data, companyName }) {
  const today = new Date().toLocaleDateString("es-CO", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Esta es una vista previa de cómo se verá tu cuenta de cobro. Puedes volver atrás si necesitas hacer cambios.
      </p>

      {/* Simulación de cuenta de cobro */}
      <div className="rounded-lg border border-slate-300 bg-white p-6 print-card">
        {/* Header con compañía */}
        <div className="mb-6 pb-4 border-b border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Cuenta de cobro</p>
          <p className="text-lg font-bold text-slate-900">{companyName}</p>
        </div>

        {/* Datos del emisor */}
        <div className="mb-6 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase">Emitido por</p>
            <p className="font-semibold text-slate-900">{data.name}</p>
            <p className="text-xs text-slate-600">
              {data.docType}: {data.docNumber}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase">Fecha</p>
            <p className="font-semibold text-slate-900">{today}</p>
            <p className="text-xs text-slate-600">
              {data.city} {data.isThirdParty ? `(A nombre de ${data.thirdPartyName})` : ""}
            </p>
          </div>
        </div>

        {/* Firma */}
        {data.signature && (
          <div className="mb-6 pb-4 border-t border-b border-slate-200 py-4">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Firma</p>
            <img src={data.signature} alt="Firma" className="h-16 object-contain" />
          </div>
        )}

        {/* Documentos adjuntos */}
        <div className="text-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Documentos adjuntos</p>
          <ul className="space-y-1 text-xs text-slate-600">
            {data.cedula && <li>✓ Cédula de identidad</li>}
            {data.certificadoBancario && <li>✓ Certificado bancario</li>}
            {data.seguridadSocial && <li>✓ Seguridad social</li>}
            {data.omitirSeguridadSocial && !data.seguridadSocial && (
              <li className="text-slate-500">• Seguridad social omitida (ingresos &lt; 2 SMLV)</li>
            )}
          </ul>
        </div>

        {/* Nota de contacto */}
        <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-600">
          <p>Contacto: {data.email} | {data.phone}</p>
        </div>
      </div>

      <p className="text-xs text-slate-500 text-center">
        En el paso siguiente, crearás tu cuenta y esta cédula de cobro será registrada en el sistema.
      </p>
    </div>
  );
}
