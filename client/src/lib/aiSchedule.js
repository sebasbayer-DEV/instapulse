// Fechas de las corridas de IA: el letrero de "último análisis" y la regla
// del análisis mensual. El backend no guarda tokens, así que no puede correr
// nada solo: el análisis del mes se dispara la primera vez que se abre la
// app en un mes que todavía no tiene análisis.
import { timeAgo } from "./timeAgo.js";
import { locale } from "./i18n.js";

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const todayKey = () => new Date().toISOString().slice(0, 10);
const snoozeKey = (igUserId) => `instapulse:monthly-snooze:${igUserId || "anon"}`;

export function formatLastRun(iso) {
  if (!iso) return null;
  const date = new Date(iso).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
  const hour = new Date(iso).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
  return { relative: timeAgo(iso), absolute: `${date} · ${hour}` };
}

export function monthName(d = new Date()) {
  const m = d.toLocaleDateString(locale(), { month: "long", year: "numeric" });
  return m.charAt(0).toUpperCase() + m.slice(1);
}

// Fecha de la próxima corrida mensual (día 1 del mes siguiente).
export function nextMonthlyRun(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).toLocaleDateString(locale(), { day: "numeric", month: "long" });
}

// ¿Toca el análisis mensual? Sí, si este mes aún no tiene análisis y el
// usuario no lo pospuso hoy.
export function isMonthlyDue(lastAnalysisAt, igUserId) {
  if (!isAutoEnabled(igUserId)) return false;
  if (lastAnalysisAt && monthKey(new Date(lastAnalysisAt)) === monthKey(new Date())) return false;
  try {
    if (localStorage.getItem(snoozeKey(igUserId)) === todayKey()) return false;
  } catch {
    /* sin storage: se muestra igual */
  }
  return true;
}

// "Más tarde": no volver a preguntar hasta mañana.
export function snoozeMonthly(igUserId) {
  try {
    localStorage.setItem(snoozeKey(igUserId), todayKey());
  } catch {
    /* sin storage: se volverá a preguntar al recargar */
  }
}

// Seguimiento automático (el análisis del día 1 de cada mes). Se puede apagar
// desde el plan de acción; queda en el navegador.
const autoKey = (igUserId) => `instapulse:auto-monthly:${igUserId || "anon"}`;
export function isAutoEnabled(igUserId) {
  try {
    return localStorage.getItem(autoKey(igUserId)) !== "off";
  } catch {
    return true;
  }
}
export function setAutoEnabled(igUserId, on) {
  try {
    localStorage.setItem(autoKey(igUserId), on ? "on" : "off");
  } catch {
    /* sin storage */
  }
}
