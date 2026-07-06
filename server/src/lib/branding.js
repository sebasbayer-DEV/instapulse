// ============================================================
//  Branding compartido por usuario (logo, color, nombre) — lo usan
//  los 3 generadores de documentos: reportes, propuestas y cobros.
// ============================================================

import { loadJson, saveJson } from "./jsonStore.js";

const DEFAULTS = {
  logoDataUrl: null, // data URL (base64) subido desde la UI; max ~500KB
  color: "#1e40af", // color primario de los documentos
  agencyName: "", // nombre de la agencia o del creador
  hideWatermark: false, // flag de plan de pago (sin pasarela todavia)
};

export function getBranding(igUserId) {
  return { ...DEFAULTS, ...loadJson(igUserId, "branding.json", {}) };
}

export function setBranding(igUserId, patch) {
  const current = getBranding(igUserId);
  const next = { ...current };
  if (typeof patch.color === "string" && /^#[0-9a-fA-F]{6}$/.test(patch.color)) next.color = patch.color;
  if (typeof patch.agencyName === "string") next.agencyName = patch.agencyName.slice(0, 120);
  if (patch.logoDataUrl === null) next.logoDataUrl = null;
  if (typeof patch.logoDataUrl === "string" && patch.logoDataUrl.startsWith("data:image/") && patch.logoDataUrl.length < 700_000) {
    next.logoDataUrl = patch.logoDataUrl;
  }
  return saveJson(igUserId, "branding.json", next);
}
