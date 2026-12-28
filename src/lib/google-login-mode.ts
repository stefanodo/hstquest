/*
 * Modo UX del botón de Google según el navegador.
 *
 * En iOS (Safari y cualquier navegador WebKit) el popup de Google
 * Identity Services no es fiable: ITP bloquea las cookies de terceros
 * que el popup necesita para devolver la credencial a la página y el
 * usuario se queda varado en accounts.google.com/gsi/transform, sin
 * entrar y sin error. La documentación de compatibilidad de Google
 * pide modo redirect en navegadores iOS: la página entera va a Google
 * y Google devuelve la credencial con un POST a nuestro endpoint
 * /api/auth/google/redirect, que crea la sesión y redirige a /mapa.
 * Sin popup no hay window.opener que cortar ni COOP que valga.
 *
 * En el resto se mantiene el popup, con FedCM donde el navegador lo
 * soporta (Chrome de escritorio). El login_uri debe estar registrado
 * tal cual como URI de redirección autorizada en Google Cloud para
 * cada origen (producción, Preview de develop y localhost).
 */

export type GoogleLoginMode =
  | { ux_mode: "popup" }
  | { ux_mode: "redirect"; login_uri: string };

export function isIosWebKit(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  /* iPadOS se presenta como Macintosh; lo delata la pantalla táctil. */
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export function googleLoginMode(
  userAgent: string,
  maxTouchPoints: number,
  origin: string
): GoogleLoginMode {
  if (isIosWebKit(userAgent, maxTouchPoints)) {
    return { ux_mode: "redirect", login_uri: `${origin}/api/auth/google/redirect` };
  }
  return { ux_mode: "popup" };
}
