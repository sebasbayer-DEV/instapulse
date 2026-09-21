// Estado del plan de acción en el navegador: qué acciones van hechas o en
// marcha y qué subtareas se tacharon. Es una ayuda personal (no un registro
// compartido), por eso vive en localStorage, atada a la cuenta y a la fecha
// del análisis: un análisis nuevo trae acciones nuevas y arranca en cero.
import { useCallback, useEffect, useState } from "react";

const key = (username, generatedAt) => `instapulse:plan:${username || "demo"}:${generatedAt || ""}`;

function read(k) {
  try {
    return JSON.parse(localStorage.getItem(k) || "{}");
  } catch {
    return {};
  }
}

function write(k, value) {
  try {
    localStorage.setItem(k, JSON.stringify(value));
  } catch {
    /* sin storage: dura hasta recargar */
  }
}

// Solo lectura (para el home): cuántas acciones van hechas.
export function readPlanProgress(username, generatedAt, total) {
  const st = read(key(username, generatedAt));
  const done = Object.values(st.actions || {}).filter((v) => v === "hecha").length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/**
 * Estado editable del plan.
 *   actions: { [i]: "pendiente" | "en_marcha" | "hecha" }
 *   subtasks: { ["i:j"]: true }
 */
export function usePlanState(username, generatedAt) {
  const k = key(username, generatedAt);
  const [state, setState] = useState(() => read(k));
  useEffect(() => setState(read(k)), [k]);

  const update = useCallback(
    (fn) =>
      setState((prev) => {
        const next = fn(prev);
        write(k, next);
        return next;
      }),
    [k]
  );

  const statusOf = (i) => state.actions?.[i] || "pendiente";
  const setStatus = (i, status) => update((p) => ({ ...p, actions: { ...(p.actions || {}), [i]: status } }));
  const toggleDone = (i) => setStatus(i, statusOf(i) === "hecha" ? "pendiente" : "hecha");
  const subDone = (i, j) => !!state.subtasks?.[`${i}:${j}`];
  const toggleSub = (i, j) =>
    update((p) => ({ ...p, subtasks: { ...(p.subtasks || {}), [`${i}:${j}`]: !p.subtasks?.[`${i}:${j}`] } }));

  return { statusOf, setStatus, toggleDone, subDone, toggleSub };
}
