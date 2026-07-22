/** @type {import('tailwindcss').Config} */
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
        sana: "#10b981", // verde (emerald-500, marca Sebas Bayer)
        alerta: "#f59e0b", // amarillo/ambar
        quemada: "#ef4444", // rojo
        // Acento de marca Sebas Bayer: azul profundo (sidebar oscuro, botones primarios, activos).
        accent: {
          DEFAULT: "#1e40af", // blue-800
          light: "#3b82f6", // blue-500
          dark: "#1e3a8a", // blue-900
        },
        // Acento secundario de marca: morado, para detalles/badges puntuales.
        brand: {
          purple: "#7c3aed", // violet-600
        },
      },
    },
  },
  plugins: [],
};
