import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/* Única fuente de verdad de la versión: package.json. */
const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  version: string;
};

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { proxy: { "/api": "http://localhost:3001" } },
  /*
   * Dos entradas HTML, una por idioma de la landing: index.html
   * (español, raíz) y en.html (inglés, /en). Cada una lleva sus
   * metadatos y su tarjeta social, para que al compartir salga
   * en el idioma de la URL; la app React es la misma.
   */
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, "index.html"),
        en: resolve(root, "en.html"),
      },
      output: {
        /*
         * Vendor en chunks propios cacheables: la landing no
         * descarga el layout de la app ni el login (lazy por
         * ruta), y React/MobX/i18n se cachean entre despliegues.
         */
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router"],
          "mobx-vendor": ["mobx", "mobx-react-lite"],
          "i18n-vendor": [
            "i18next",
            "react-i18next",
            "i18next-browser-languagedetector",
          ],
        },
      },
    },
  },
});
