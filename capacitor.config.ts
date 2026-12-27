import type { CapacitorConfig } from "@capacitor/cli";

/*
 * HST Quest iOS con Capacitor: el paquete web compilado (dist/) viaja
 * dentro de la app y se sirve en local (capacitor://localhost). Nunca
 * se carga la web remota: no hay `server.url`. La app solo llama por
 * HTTPS a la API de producción en Vercel (src/lib/api-base.ts).
 *
 * appId provisional pero pensado como definitivo: com.stefanodo.hstquest.
 * OJO: tras subir el primer build a App Store Connect, el bundle ID ya
 * no se puede cambiar. Stefano debe confirmarlo antes de ese momento;
 * con cuenta gratuita en su iPhone todavía se puede ajustar.
 */
const config: CapacitorConfig = {
  appId: "com.stefanodo.hstquest",
  appName: "HST Quest",
  webDir: "dist",
  backgroundColor: "#0b0e1a",
  ios: {
    // El contenido respeta las safe areas vía CSS (env(safe-area-inset-*)).
    contentInset: "never",
    backgroundColor: "#0b0e1a",
  },
  server: {
    // Sin url remota a propósito: paquete local, API remota.
    cleartext: false,
  },
};

export default config;
