/**
 * Versión del release, inyectada en build desde package.json
 * (única fuente de verdad: ver `define` en vite.config.ts y vitest.config.ts).
 * Nunca escribir el número a mano en un componente.
 */
export const APP_VERSION: string = __APP_VERSION__;
