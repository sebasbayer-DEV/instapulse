import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// El frontend llama a /api/... y Vite lo redirige al backend (evita CORS en dev).
//
// `base` define el prefijo con el que se piden los assets del build. En
// produccion la app vive en https://sebasbayer.com/creatorpulse (Netlify hace
// de proxy hacia Railway), asi que los <script>/<link> tienen que apuntar a
// /creatorpulse/assets/... o el navegador los busca en la raiz del sitio —
// donde vive la web personal, no la app.
//
// Se controla con VITE_BASE_PATH para no clavarlo: en dev queda "/" y el
// dominio de Railway sigue sirviendo la app igual (ver el express.static
// montado en /creatorpulse en server/src/index.js).
export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE_PATH || (command === "build" ? "/creatorpulse/" : "/"),
  plugins: [react()],
  server: {
    port: 5173,
    // Permite acceder via el tunel de ngrok (dominio temporal para probar
    // el login con Facebook, que exige HTTPS). Cambia si el subdominio de
    // ngrok cambia (el free tier no da un dominio fijo).
    allowedHosts: [".ngrok-free.dev", ".ngrok-free.app", ".ngrok.io"],
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
}));
