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
  const discountPercent = Math.min(100, Math.max(0, Number(proposal?.discountPercent) || 0));
  const discount = subtotal * (discountPercent / 100);
  const taxRate = Math.max(0, Number(proposal?.taxRate) || 0);
  const taxable = subtotal - discount;
  // "Los valores incluyen impuestos": el IVA ya esta dentro del precio, asi que
  // se muestra desglosado pero no se vuelve a sumar.
  const included = !!proposal?.pricesIncludeTax;
  const tax = included ? taxable - taxable / (1 + taxRate / 100) : taxable * (taxRate / 100);
  return { subtotal, discountPercent, discount, taxRate, tax, total: included ? taxable : taxable + tax };
}

/**
 * Margen bruto sobre el total, a partir del costo interno que se carga en cada
 * bloque. Devuelve null si no hay ningun costo cargado: sin costos el margen
 * no se puede saber, y un numero inventado seria peor que no mostrar nada.
 */
export function proposalMargin(proposal) {
  const items = proposal?.items || [];
  const cost = items.reduce((sum, x) => sum + (Number(x.cost) || 0), 0);
  if (cost <= 0) return null;
  const { total } = proposalTotals(proposal);
  if (total <= 0) return null;
  return { cost, profit: total - cost, percent: Math.round(((total - cost) / total) * 100) };
}
