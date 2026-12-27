/// <reference types="vite/client" />

/** Versión del release inyectada en build desde package.json (vite.config.ts). */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** Base absoluta de la API; solo para builds nativos o pruebas. */
  readonly VITE_API_BASE_URL?: string;
}
