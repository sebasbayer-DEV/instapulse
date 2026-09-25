// Abre la invitación a Pro desde cualquier parte de la app (la escucha App.jsx).
// `reason` dice qué se quiso usar, para mostrarlo arriba del modal.
export const UPGRADE_EVENT = "cp:upgrade";
export const openUpgrade = (reason = null) => window.dispatchEvent(new CustomEvent(UPGRADE_EVENT, { detail: { reason } }));
