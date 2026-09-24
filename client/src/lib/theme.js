// ============================================================
//  Tema personalizable por cuenta (Personalizar): color de énfasis y color
//  del menú. Se aplican como variables CSS sobre <html>, que Tailwind lee
//  en `ambar` y `menu` (tailwind.config.js). Sin personalizar, quedan los
//  valores del manual de marca definidos en index.css.
// ============================================================

export const DEFAULT_ACCENT = "#E8A33D";
export const DEFAULT_MENU = "#202124";

const HEX = /^#[0-9a-fA-F]{6}$/;

function toRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Mezcla un color con otro (0 = el original, 1 = el otro).
function mix([r, g, b], [r2, g2, b2], t) {
  return [r + (r2 - r) * t, g + (g2 - g) * t, b + (b2 - b) * t].map(Math.round);
}

/** Luminancia relativa (WCAG), 0 = negro, 1 = blanco. */
export function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** El menú lleva texto claro encima: solo se aceptan fondos oscuros. */
export const isDarkEnough = (hex) => HEX.test(hex) && luminance(hex) < 0.2;

const channels = (rgb) => rgb.join(" ");

export function applyTheme({ accentColor, menuColor } = {}) {
  const root = document.documentElement.style;
  if (HEX.test(accentColor || "")) {
    const rgb = toRgb(accentColor);
    root.setProperty("--brand-accent", channels(rgb));
    // Variante para TEXTO sobre fondo claro: se oscurece hasta tener contraste.
    let dark = rgb;
    for (let t = 0.1; t <= 0.9 && luminance(`#${dark.map((c) => c.toString(16).padStart(2, "0")).join("")}`) > 0.12; t += 0.1) {
      dark = mix(rgb, [0, 0, 0], t);
    }
    root.setProperty("--brand-accent-dark", channels(dark));
    root.setProperty("--brand-accent-light", channels(mix(rgb, [255, 255, 255], 0.4)));
  } else {
    ["--brand-accent", "--brand-accent-dark", "--brand-accent-light"].forEach((v) => root.removeProperty(v));
  }
  if (isDarkEnough(menuColor || "")) root.setProperty("--brand-menu", channels(toRgb(menuColor)));
  else root.removeProperty("--brand-menu");
}

export const resetTheme = () => applyTheme({});
