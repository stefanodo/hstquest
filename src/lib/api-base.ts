/*
 * Base de la API según dónde corre el cliente.
 *
 * - Web (Vercel, Docker, Vite en local): mismo origen, rutas relativas
 *   `/api/...` y cookie de sesión same-origin. Sin cambios.
 * - App nativa Capacitor en iOS: el paquete web vive en local dentro de
 *   la app con origen `capacitor://localhost`, así que las rutas
 *   relativas apuntarían a la propia app. Ahí la API es la de producción
 *   en Vercel por HTTPS. Nunca se carga la web remota: solo viajan las
 *   llamadas REST a la API.
 *
 * `VITE_API_BASE_URL` permite apuntar a otro backend (p. ej. un Preview)
 * sin tocar código; en la web de producción no se define.
 */
export const PRODUCTION_API_BASE = "https://hst-quest.vercel.app";

export interface LocationLike {
  protocol: string;
  hostname: string;
}

/** ¿Corre dentro del WebView nativo de Capacitor (iOS: capacitor://localhost)? */
export function isNativeApp(loc: LocationLike): boolean {
  return loc.protocol === "capacitor:";
}

/** Base absoluta de la API, o "" para mismo origen en la web. */
export function resolveApiBase(loc: LocationLike, override?: string | null): string {
  const clean = override?.trim().replace(/\/+$/, "");
  if (clean) return clean;
  return isNativeApp(loc) ? PRODUCTION_API_BASE : "";
}

/** Une la base con una ruta de API o de asset servido por la API. */
export function apiUrl(path: string, base: string): string {
  if (!path.startsWith("/")) return path;
  return `${base}${path}`;
}

/** Resuelve una URL devuelta por la API (avatar, fotos) para <img src>. */
export function resolveAssetUrl(url: string | null, base: string): string | null {
  if (!url) return null;
  return apiUrl(url, base);
}
