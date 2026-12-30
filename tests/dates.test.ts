import { describe, expect, test } from "vitest";
import { formatCalendarDate } from "../src/lib/dates";

describe("formatCalendarDate: orden por idioma, función central", () => {
  test("inglés corto: Wed, Jan 1 (nunca Wed 1 Jan)", () => {
    expect(formatCalendarDate("2025-01-01", "en")).toBe("Wed, Jan 1");
    expect(formatCalendarDate("2026-12-30", "en")).toBe("Wed, Dec 30");
  });

  test("español corto natural: mié, 1 ene", () => {
    expect(formatCalendarDate("2025-01-01", "es")).toBe("mié, 1 ene");
    expect(formatCalendarDate("2026-12-30", "es-ES")).toBe("mié, 30 dic");
  });

  test("largo para bloqueo: Wednesday, January 1 / miércoles, 1 de enero", () => {
    expect(formatCalendarDate("2025-01-01", "en", "long")).toBe("Wednesday, January 1");
    expect(formatCalendarDate("2025-01-01", "es", "long")).toBe("miércoles, 1 de enero");
  });

  test("con año: Jan 1, 2027 / 1 ene 2027 y largo con año", () => {
    expect(formatCalendarDate("2027-01-01", "en", "dayMonthYear")).toBe("Jan 1, 2027");
    expect(formatCalendarDate("2027-01-01", "es", "dayMonthYear")).toBe("1 ene 2027");
    expect(formatCalendarDate("2027-01-01", "en", "longYear")).toBe("January 1, 2027");
    expect(formatCalendarDate("2027-01-01", "en", "dayMonth")).toBe("January 1");
  });

  test("clave inválida se devuelve tal cual, sin inventar fecha", () => {
    expect(formatCalendarDate("no-es-fecha", "en")).toBe("no-es-fecha");
  });
});
