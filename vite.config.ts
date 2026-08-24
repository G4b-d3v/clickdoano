import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        home: resolve(__dirname, "index.html"),
        game: resolve(__dirname, "jogar/index.html"),
        lab: resolve(__dirname, "click-lab/index.html"),
        guide: resolve(__dirname, "como-jogar/index.html"),
        updates: resolve(__dirname, "novidades/index.html"),
        about: resolve(__dirname, "sobre/index.html"),
        privacy: resolve(__dirname, "privacidade/index.html"),
        terms: resolve(__dirname, "termos/index.html"),
        notFound: resolve(__dirname, "404.html")
      }
    }
  }
});
