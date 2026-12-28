/*
 * Shared copy (namespace "common"), English. Typed against the
 * Spanish source shape: Widen turns the literal strings of the
 * `as const` Spanish resource into `string` while keeping every
 * key, so a missing or extra key does not compile.
 */
type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> };

export const common: Widen<typeof import("../es/common").common> = {
  language: {
    label: "Language",
  },
  connection: {
    serverError: "Could not reach the server",
    offline: "You're offline: changes won't be saved until the connection is back.",
    online: "Connection restored.",
  },
  actions: {
    close: "Close",
    cancel: "Cancel",
    retry: "Retry",
    previous: "Previous",
    next: "Next",
  },
  loading: {
    adventure: "Loading your adventure…",
    plain: "Loading…",
  },
  nav: {
    ariaLabel: "Main navigation",
    mapa: "Map",
    mision: "Mission",
    heroe: "Hero",
    ajustes: "Settings",
  },
  toasts: {
    closeNotice: "Dismiss notification",
  },
};
