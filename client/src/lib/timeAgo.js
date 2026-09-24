import { tx } from "./i18n.js";

// Fecha relativa ("Hace 3 días" / "3 days ago") para tarjetas de publicaciones.
export function timeAgo(iso) {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / 86400000);
  if (days <= 0) return tx("Hoy", "Today");
  if (days === 1) return tx("Hace 1 día", "1 day ago");
  if (days < 7) return tx(`Hace ${days} días`, `${days} days ago`);
  const weeks = Math.floor(days / 7);
  if (weeks === 1) return tx("Hace 1 semana", "1 week ago");
  if (weeks < 5) return tx(`Hace ${weeks} semanas`, `${weeks} weeks ago`);
  const months = Math.floor(days / 30);
  if (months <= 1) return tx("Hace 1 mes", "1 month ago");
  if (months < 12) return tx(`Hace ${months} meses`, `${months} months ago`);
  const years = Math.floor(days / 365);
  return years === 1 ? tx("Hace 1 año", "1 year ago") : tx(`Hace ${years} años`, `${years} years ago`);
}
