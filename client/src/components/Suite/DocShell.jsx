// Cascaron comun de los documentos (reporte / propuesta / cuenta de cobro):
// pagina blanca tipo A4, encabezado con branding del usuario y pie con la
// marca de agua "Generado con InstaPulse" (removible via hideWatermark).
export default function DocShell({ branding, hideWatermark, children }) {
  const color = branding?.color || "#1e40af";
  return (
    <div className="doc-page mx-auto w-full max-w-3xl bg-white text-slate-900 shadow-sm print:shadow-none">
      <div style={{ background: color }} className="h-2 w-full rounded-t-xl print:rounded-none" />
      <div className="px-8 py-8 sm:px-12">
        {children}
        {!hideWatermark && (
          <p className="mt-10 border-t border-slate-100 pt-4 text-center text-[10px] tracking-wide text-slate-400">
            Generado con <span className="font-bold">InstaPulse</span> · instapulse.sebasbayer.com
          </p>
        )}
      </div>
    </div>
  );
}

/** Encabezado de documento: logo + agencia a la izquierda, titulo a la derecha. */
export function DocHeader({ branding, title, subtitle }) {
  const color = branding?.color || "#1e40af";
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-center gap-3">
        {branding?.logoDataUrl && <img src={branding.logoDataUrl} alt="" className="h-12 w-12 rounded-lg object-contain" />}
        {branding?.agencyName && <div className="text-sm font-extrabold tracking-wide text-slate-900">{branding.agencyName}</div>}
      </div>
      <div className="text-right">
        <div className="text-lg font-extrabold" style={{ color }}>
          {title}
        </div>
        {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
      </div>
    </div>
  );
}

/** Titulo de seccion dentro del documento. */
export function DocSection({ color, title, children }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 border-b pb-1.5 text-sm font-extrabold uppercase tracking-wide" style={{ color: color || "#1e40af", borderColor: `${color || "#1e40af"}33` }}>
        {title}
      </h2>
      {children}
    </section>
  );
}
