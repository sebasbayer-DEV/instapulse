// Estados de una cotizacion, en un solo lugar: los usan la pantalla principal,
// el detalle y el editor. La clave "aceptada" se conserva porque es la que ya
// escribieron las propuestas existentes y la que graba el link publico; en
// pantalla se llama "Aprobada".
import { tx } from "../../lib/i18n.js";

export const PROPOSAL_STATUS = {
  borrador:  { get label() { return tx("Borrador", "Draft"); },    dot: "bg-slate-400",  chip: "bg-slate-100 text-slate-600" },
  revision:  { get label() { return tx("En revisión", "In review"); }, dot: "bg-ambar",      chip: "bg-ambar/15 text-ambar-dark" },
  enviada:   { get label() { return tx("Enviada", "Sent"); },     dot: "bg-sky-500",    chip: "bg-sky-500/10 text-sky-700" },
  vista:     { get label() { return tx("Vista", "Viewed"); },       dot: "bg-violet-500", chip: "bg-violet-500/10 text-violet-700" },
  aceptada:  { get label() { return tx("Aprobada", "Approved"); },    dot: "bg-sana",       chip: "bg-sana/15 text-sana" },
  rechazada: { get label() { return tx("Rechazada", "Rejected"); },   dot: "bg-quemada",    chip: "bg-quemada/15 text-quemada" },
  vencida:   { get label() { return tx("Vencida", "Expired"); },     dot: "bg-slate-400",  chip: "bg-slate-200 text-slate-600" },
};

export const STATUS_ORDER = ["borrador", "revision", "enviada", "vista", "aceptada", "rechazada", "vencida"];

/** Sigue en juego: ni cerrada ni vencida. */
export const EN_JUEGO = ["borrador", "revision", "enviada", "vista"];
/** Ya salió hacia el cliente y todavía no tiene respuesta. */
export const EN_NEGOCIACION = ["revision", "enviada", "vista"];
/** Todavía no se envió. */
export const SIN_ENVIAR = ["borrador", "revision"];

export const statusMeta = (s) => PROPOSAL_STATUS[s] || PROPOSAL_STATUS.borrador;

/** Montos grandes en la forma corta de los indicadores: $126.4M */
export function compactMoney(n) {
  const v = Number(n) || 0;
  const short = (x, suffix) => `$${(x % 1 === 0 ? x : x.toFixed(1))}${suffix}`;
  if (v >= 1e12) return short(Math.round((v / 1e12) * 10) / 10, tx("B", "T"));
  if (v >= 1e9) return short(Math.round((v / 1e9) * 10) / 10, tx("MM", "B"));
  if (v >= 1e6) return short(Math.round((v / 1e6) * 10) / 10, "M");
  if (v >= 1e3) return `$${Math.round(v / 1e3)}K`;
  return `$${Math.round(v)}`;
}
