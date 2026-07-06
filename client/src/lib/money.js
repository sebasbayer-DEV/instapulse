// Formato de montos al estilo es-CO (1.234.567) — COP por defecto, USD opcional.
export const fmtCOP = (n) => `$${Math.round(Number(n) || 0).toLocaleString("es-CO")} COP`;
export const fmtUSD = (n) => `$${(Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })} USD`;
export const fmtNum = (n) => Math.round(Number(n) || 0).toLocaleString("es-CO");
