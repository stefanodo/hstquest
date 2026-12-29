import { inject, track } from "@vercel/analytics";

/*
 * Vercel Web Analytics: visitas y clicks sin cookies y sin datos
 * personales. El script y el envío van por el mismo origen
 * (/_vercel/insights/*), así que la CSP actual ('self') ya los
 * cubre sin abrir dominios nuevos. Solo registra algo cuando Web
 * Analytics está activado en el panel de Vercel del proyecto;
 * en local y en Preview sin activar, no envía nada.
 *
 * Eventos (nombres estables, propiedades sin datos personales):
 * - enter_train_click: «Entrar a entrenar» y accesos al login,
 *   con la zona de la landing (nav/hero/free/final/footer).
 * - method_click: «El método HST» (nav/footer).
 * - plus_click: tarjeta del plan Plus en la landing.
 * - language_change: selector ES/EN, con el idioma elegido.
 * - login_completed: login con Google completado.
 */

export type AnalyticsEvent =
  | "enter_train_click"
  | "method_click"
  | "plus_click"
  | "language_change"
  | "login_completed";

export function initAnalytics(): void {
  inject();
}

export function trackEvent(
  name: AnalyticsEvent,
  properties?: Record<string, string>
): void {
  track(name, properties);
}
