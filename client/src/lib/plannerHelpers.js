// Helpers compartidos por los componentes del Planificador (lista, detalle, calendario).
import { tx, locale } from "./i18n.js";

export const FORMATOS = ["Reel", "Carrusel", "Foto"];
// Etiqueta visible del formato (el valor guardado sigue en español).
export const formatoLabel = (f) => ({ Reel: "Reel", Carrusel: tx("Carrusel", "Carousel"), Foto: tx("Foto", "Photo") })[f] || f;

// Mismos colores que ContentIdeas.jsx (consistencia visual con el resto de la app).
export const FORMAT_STYLE = {
  Reel: { chip: "bg-fuchsia-500/15 text-fuchsia-600", solid: "bg-fuchsia-500/20 text-fuchsia-700" },
  Carrusel: { chip: "bg-sky-500/15 text-sky-600", solid: "bg-sky-500/20 text-sky-700" },
  Foto: { chip: "bg-amber-500/15 text-amber-600", solid: "bg-amber-500/20 text-amber-700" },
};
export const formatStyle = (f) => FORMAT_STYLE[f] || { chip: "bg-slate-100 text-slate-700", solid: "bg-slate-100 text-slate-700" };

// Estados de una pieza (el valor guardado sigue en español; esto es sólo la etiqueta).
export const ESTADOS_PLAN = ["planeado", "grabado", "editado", "publicado", "descartado"];
export const estadoLabel = (e) =>
  ({
    planeado: tx("📋 Planeado", "📋 Planned"),
    grabado: tx("🎥 Grabado", "🎥 Shot"),
    editado: tx("✏️ Editado", "✏️ Edited"),
    publicado: tx("✅ Publicado", "✅ Published"),
    descartado: tx("🚫 Descartado", "🚫 Discarded"),
  })[e] || e;

export const ESTADO_STYLE = {
  planeado: "border-slate-200 bg-white text-slate-700",
  grabado: "border-amber-500/40 bg-amber-500/10 text-amber-600",
  editado: "border-sky-500/40 bg-sky-500/10 text-sky-600",
  publicado: "border-sana/40 bg-sana/10 text-sana",
  descartado: "border-slate-200 bg-slate-50 text-slate-400 line-through",
};

// --- Fechas ("YYYY-MM-DD") ---
export const parseFecha = (f) => {
  const [y, m, d] = (f || "").split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const fmtFecha = (f) => (f ? parseFecha(f).toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" }) : null);
export const weekLabel = (f) => {
  const d = parseFecha(f);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // lunes de esa semana
  const day = d.toLocaleDateString(locale(), { day: "numeric", month: "short" });
  return tx(`Semana del ${day}`, `Week of ${day}`);
};
export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const addDays = (fecha, n) => {
  const d = parseFecha(fecha);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Una pieza "planeada" sin guion/copy todavia es un borrador (derivado, no es un estado nuevo en backend).
export const isBorrador = (item) => item.estado === "planeado" && !item.guion?.trim() && !item.copy?.trim();
export const hasDetail = (item) => !!(item.guion || item.copy || item.hashtags || item.concepto || item.notas);
