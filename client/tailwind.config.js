/** @type {import('tailwindcss').Config} */
//
// Paleta del Manual de Identidad Visual — Sebas Bayer v1 (julio 2026).
//
//   CARBON  #202124  domina textos y fondos oscuros
//   AMBAR   #E8A33D  se RESERVA para el monograma y detalles de enfasis
//   MARFIL  #F7F4EE  fondo calido; evita el contraste clinico del blanco puro
//   BLANCO  #FFFFFF  superficies de tarjeta
//
// Por que `accent` es carbon y no ambar: `accent` pinta ~400 lugares (todos
// los botones primarios y estados activos). Si fuera ambar, el color que el
// manual reserva para el enfasis pasaria a ser el color de fondo de la app y
// dejaria de enfatizar nada. El carbon manda —como dice el manual— y el
// ambar entra donde de verdad hay que mirar.
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  // "class" (no la preferencia del SO): el tema oscuro es una eleccion por
  // informe (OnePager/Reporte), no una preferencia global de la app — se
  // activa envolviendo el documento en una clase "dark", no automaticamente.
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      colors: {
        // Colores del semaforo del termometro (estado, no de marca).
        sana: "#10b981", // verde (emerald-500)
        // El ambar de marca y el ambar de "alerta" no pueden ser el mismo
        // tono: si lo fueran, un aviso y un dato destacado se leerian igual.
        // Este es mas quemado y oscuro — sigue diciendo "ojo" sin competir.
        alerta: "#B45309", // amber-700
        quemada: "#ef4444", // rojo
        // Acento principal = CARBON. Botones primarios, sidebar, activos.
        accent: {
          DEFAULT: "#202124", // carbon del manual
          light: "#3A3D44", // hovers y bordes sobre oscuro
          dark: "#101114", // presionado / degradado de sidebar
        },
        // AMBAR de marca: monograma y detalles de enfasis, nada mas.
        // Personalizable por cuenta (Personalizar → color de énfasis): los
        // valores reales viven en variables CSS (index.css + lib/theme.js).
        // Sin personalizar son los del manual: #E8A33D / #8A5A12 / #F2C179.
        ambar: {
          DEFAULT: "rgb(var(--brand-accent) / <alpha-value>)",
          // Sobre marfil/blanco, el ambar puro no llega a contraste legible
          // para texto (~2.1:1). Esta variante si (~4.6:1) y se usa cuando el
          // ambar tiene que ser TEXTO, no superficie.
          dark: "rgb(var(--brand-accent-dark) / <alpha-value>)",
          light: "rgb(var(--brand-accent-light) / <alpha-value>)",
        },
        // Fondo del menu lateral (personalizable; por defecto el carbon).
        menu: "rgb(var(--brand-menu) / <alpha-value>)",
        marfil: "#F7F4EE",
        carbon: "#202124",
      },
      letterSpacing: {
        // El manual pide el nombre "en mayusculas con espaciado amplio".
        marca: "0.22em",
      },
    },
  },
  plugins: [],
};
