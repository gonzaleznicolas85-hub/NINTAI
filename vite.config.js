import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo, atiende /api/catalogo con la misma función que corre en Netlify.
const apiLocal = {
  name: "api-local",
  configureServer(server) {
    server.middlewares.use("/api/catalogo", async (_req, res) => {
      const { default: fn } = await server.ssrLoadModule("/netlify/functions/catalogo.mjs");
      const r = await fn();
      res.statusCode = r.status;
      res.setHeader("Content-Type", "application/json");
      res.end(await r.text());
    });
  },
};

// "vite build --mode catalogo" arma solo el catálogo, para publicarlo en un sitio aparte.
export default defineConfig(({ mode }) => ({
  plugins: [react(), apiLocal],
  build: { rollupOptions: { input: mode === "catalogo" ? ["catalogo.html"] : ["index.html", "catalogo.html"] } },
}));
