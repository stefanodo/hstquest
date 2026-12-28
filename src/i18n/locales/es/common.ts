/*
 * Textos compartidos (namespace "common"), español: idioma fuente.
 * Los usan el selector de idioma, la raíz de la app (conexión), la
 * navegación principal y las acciones genéricas de los diálogos.
 * El inglés (locales/en/common.ts) satisface esta misma forma
 * tipada: una clave que falte en un idioma no compila.
 */
export const common = {
  language: {
    label: "Idioma",
  },
  connection: {
    serverError: "No se pudo contactar con el servidor",
    offline: "Sin conexión: los cambios no se guardarán hasta que vuelva la red.",
    online: "Conexión recuperada.",
  },
  actions: {
    close: "Cerrar",
    cancel: "Cancelar",
    retry: "Reintentar",
    previous: "Anterior",
    next: "Siguiente",
  },
  loading: {
    adventure: "Cargando tu aventura…",
    plain: "Cargando…",
  },
  nav: {
    ariaLabel: "Navegación principal",
    mapa: "Mapa",
    mision: "Misión",
    heroe: "Héroe",
    ajustes: "Ajustes",
  },
  toasts: {
    closeNotice: "Cerrar aviso",
  },
} as const;
