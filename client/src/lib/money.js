// Formato de montos al estilo es-CO (1.234.567) — COP por defecto, USD opcional.
export const fmtCOP = (n) => `$${Math.round(Number(n) || 0).toLocaleString("es-CO")} COP`;
export const fmtUSD = (n) => `$${(Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })} USD`;
export const fmtNum = (n) => Math.round(Number(n) || 0).toLocaleString("es-CO");

/**
 * Total de una seccion de la propuesta. Si la seccion tiene tabla de precios,
 * manda la tabla (la cantidad/valor de la seccion quedan sin uso); si no,
 * cantidad x valor unitario, y x meses cuando la propuesta se cobra por horas.
 */
export function itemTotal(item, pricingType) {
  if (!item) return 0;
  const rows = item.priceOptions || [];
  if (rows.length) {
    return rows.reduce((sum, o) => sum + (Number(o.quantity) || 1) * (Number(o.unitPrice ?? o.priceCop) || 0), 0);
  }
  const months = pricingType === "hourly" ? Number(item.months) || 1 : 1;
  return (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0) * months;
}

/**
 * Subtotal, descuento, impuesto y total de una propuesta.
 *
 * Es la UNICA fuente de verdad de estos numeros: la usan tanto el documento
 * (ProposalView) como el panel de resumen del editor. Si cada uno calculara
 * por su lado, el panel podria prometer un total que el PDF no dice.
 */
export function proposalTotals(proposal) {
  const items = proposal?.items || [];
  const subtotal = items.reduce((sum, x) => sum + itemTotal(x, proposal?.pricingType), 0);
  const discount = Math.min(subtotal, Math.max(0, Number(proposal?.discount) || 0));
  const taxRate = Math.max(0, Number(proposal?.taxRate) || 0);
  const taxable = subtotal - discount;
  const tax = taxable * (taxRate / 100);
  return { subtotal, discount, taxRate, tax, total: taxable + tax };
}
