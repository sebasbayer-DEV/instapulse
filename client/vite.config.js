import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// El frontend llama a /api/... y Vite lo redirige al backend (evita CORS en dev).
export default defineConfig({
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
});
