// Estados de una cotizacion, en un solo lugar: los usan la pantalla principal,
// el detalle y el editor. La clave "aceptada" se conserva porque es la que ya
// escribieron las propuestas existentes y la que graba el link publico; en
// pantalla se llama "Aprobada".
export const PROPOSAL_STATUS = {
  borrador:  { label: "Borrador",    dot: "bg-slate-400",  chip: "bg-slate-100 text-slate-600" },
  revision:  { label: "En revisión", dot: "bg-ambar",      chip: "bg-ambar/15 text-ambar-dark" },
  enviada:   { label: "Enviada",     dot: "bg-sky-500",    chip: "bg-sky-500/10 text-sky-700" },
  vista:     { label: "Vista",       dot: "bg-violet-500", chip: "bg-violet-500/10 text-violet-700" },
  aceptada:  { label: "Aprobada",    dot: "bg-sana",       chip: "bg-sana/15 text-sana" },
  rechazada: { label: "Rechazada",   dot: "bg-quemada",    chip: "bg-quemada/15 text-quemada" },
  vencida:   { label: "Vencida",     dot: "bg-slate-400",  chip: "bg-slate-200 text-slate-600" },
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
  if (v >= 1e12) return short(Math.round((v / 1e12) * 10) / 10, "B");
  if (v >= 1e9) return short(Math.round((v / 1e9) * 10) / 10, "MM");
  if (v >= 1e6) return short(Math.round((v / 1e6) * 10) / 10, "M");
  if (v >= 1e3) return `$${Math.round(v / 1e3)}K`;
  return `$${Math.round(v)}`;
}
