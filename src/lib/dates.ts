/**
 * Formato central de fechas visibles, por idioma de la app.
 *
 * Inglés en orden mes-día, como pidió Stefano: «Wed, Jan 1»
 * (nunca «Wed 1 Jan» de en-GB). Español en su orden natural:
 * «mié, 1 ene». Toda fecha visible pasa por aquí; nada de
 * toLocaleDateString suelto por pantalla.
 */
export type CalendarDateStyle = "short" | "long" | "dayMonth" | "dayMonthYear" | "longYear";

const OPTIONS: Record<CalendarDateStyle, Intl.DateTimeFormatOptions> = {
  // Mapa/calendario: «Wed, Jan 1» / «mié, 1 ene».
  short: { weekday: "short", month: "short", day: "numeric" },
  // Bloqueo en Misión: «Wednesday, January 1» / «miércoles, 1 de enero».
  long: { weekday: "long", month: "long", day: "numeric" },
  // Detalle de sesión completada: «January 1» / «1 de enero».
  dayMonth: { month: "long", day: "numeric" },
  // Peso/fotos: «Jan 1, 2027» / «1 ene 2027».
  dayMonthYear: { month: "short", day: "numeric", year: "numeric" },
  // Medalla: «January 1, 2027» / «1 de enero de 2027».
  longYear: { month: "long", day: "numeric", year: "numeric" },
};

/** Clave YYYY-MM-DD como fecha local a mediodía, sin salto UTC. */
function parseLocalKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

export function formatCalendarDate(
  value: string | Date,
  language: string | null | undefined,
  style: CalendarDateStyle = "short"
): string {
  const date = typeof value === "string" ? parseLocalKey(value) ?? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value : "";
  const locale = language?.startsWith("en") ? "en-US" : "es-ES";
  return new Intl.DateTimeFormat(locale, OPTIONS[style]).format(date);
}
