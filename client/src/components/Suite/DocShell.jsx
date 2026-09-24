import { tx } from "../../lib/i18n.js";
// Cascaron comun de los documentos (reporte / propuesta / cuenta de cobro):
// pagina blanca tipo A4, encabezado con branding del usuario y pie con la
// marca de agua "Generado con Creator Pulse" (removible via hideWatermark).
const FONT_STACKS = {
  inter: "'Inter', system-ui, sans-serif",
  georgia: "Georgia, 'Times New Roman', serif",
  arial: "Arial, Helvetica, sans-serif",
};

// theme="dark" es una eleccion POR INFORME (no la preferencia del sistema
// operativo) — envuelve el documento en la clase "dark" de Tailwind, que
// activa las variantes dark: de los componentes que viven adentro.
export default function DocShell({ branding, hideWatermark, fontFamily, theme, children }) {
  const color = branding?.color || "#202124";
  return (
    <div className={theme === "dark" ? "dark" : ""}>
      <div
        className="doc-page mx-auto w-full max-w-3xl bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100 print:shadow-none"
        style={fontFamily ? { fontFamily: FONT_STACKS[fontFamily] || FONT_STACKS.inter } : undefined}
      >
        <div style={{ background: color }} className="h-2 w-full rounded-t-xl print:rounded-none" />
        <div className="px-8 py-8 sm:px-12">
          {children}
          {!hideWatermark && (
            <p className="mt-10 border-t border-slate-100 pt-4 text-center text-[10px] tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
              {tx("Generado con", "Generated with")} <span className="font-bold">Creator Pulse</span> · instapulse.sebasbayer.com
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Encabezado de documento. Si el documento trae logo de cliente propio
 * (reportes personalizados), ese pasa a ser la marca principal a la
 * izquierda y la marca de la agencia queda como sello secundario junto
 * al título; si no, el comportamiento es el de siempre (logo+nombre de
 * agencia a la izquierda).
 *
 * ownContent=false (informe armado 100% con contenido de creadores
 * externos, sin publicaciones propias): se suprime la marca de la agencia
 * por completo — no correspondería tu logo en un análisis que no es tuyo.
 */
export function DocHeader({ branding, clientLogoDataUrl, title, subtitle, ownContent = true }) {
  const color = branding?.color || "#202124";
  const showAgencyMark = ownContent && branding?.logoDataUrl;
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-center gap-3">
        {clientLogoDataUrl ? (
          <img src={clientLogoDataUrl} alt="" className="h-12 w-auto max-w-[180px] object-contain" />
        ) : (
          <>
            {showAgencyMark && <img src={branding.logoDataUrl} alt="" className="h-12 w-12 rounded-lg object-contain" />}
            {ownContent && branding?.agencyName && <div className="text-sm font-extrabold tracking-wide text-slate-900 dark:text-slate-100">{branding.agencyName}</div>}
          </>
        )}
      </div>
      <div className="flex items-start gap-3">
        <div className="text-right">
          <div className="text-lg font-extrabold" style={{ color }}>
            {title}
          </div>
          {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
        </div>
        {clientLogoDataUrl && showAgencyMark && (
          <img src={branding.logoDataUrl} alt="" title={branding.agencyName} className="mt-0.5 h-7 w-7 shrink-0 rounded object-contain opacity-70" />
        )}
      </div>
    </div>
  );
}

/** Titulo de seccion dentro del documento. */
export function DocSection({ color, title, children }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 border-b pb-1.5 text-sm font-extrabold uppercase tracking-wide" style={{ color: color || "#202124", borderColor: `${color || "#202124"}33` }}>
        {title}
      </h2>
      {children}
    </section>
  );
}
