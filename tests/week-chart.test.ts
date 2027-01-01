import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { weekChartValues } from "../src/lib/hst";

// Caso Stefano 2 ene 2027 00:04: Sesión 1 mié 30 dic y Sesión 2
// vie 1 ene completadas, anillo 2/3, pero el gráfico Semana de iOS
// salía vacío. La ventana son los últimos 7 días locales
// (27 dic – 2 ene) y las barras van en mié y vie.
describe("gráfico Semana (últimos 7 días locales)", () => {
  const completed = {
    0: { date: "2026-12-30T18:00:00.000Z", xp: 100 },
    1: { date: "2027-01-01T18:00:00.000Z", xp: 100 },
  };
  const now = new Date(2027, 0, 2, 0, 4);

  it("pinta 30 dic y 1 ene vistos el 2 ene de madrugada", () => {
    const cols = weekChartValues(completed, 0, now);
    expect(cols.map((c) => c.dateKey)).toEqual([
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    // Domingo primero: D L M X J V S, los 7 ejes.
    expect(cols.map((c) => c.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(cols.map((c) => c.value)).toEqual([0, 0, 0, 1, 0, 1, 0]);
    expect(cols.reduce((acc, c) => acc + c.value, 0)).toBe(2);
    // Descanso y fin de semana también se pintan, diferenciados.
    expect(cols.map((c) => c.kind)).toEqual([
      "weekend", "pending", "rest", "session", "rest", "session", "weekend",
    ]);
    expect(cols.map((c) => c.barValue)).toEqual([0.35, 0, 0.35, 1, 0.35, 1, 0.35]);
  });

  it("hoy suma la fracción de la sesión en curso", () => {
    const cols = weekChartValues(completed, 0.5, now);
    expect(cols[6].value).toBe(0.5);
  });

  it("iOS a paridad: helper espejo y eje X categórico", () => {
    const logic = readFileSync("ios/HSTQuest/Models/HSTLogic.swift", "utf8");
    const mapa = readFileSync("ios/HSTQuest/Views/MapaView.swift", "utf8");
    expect(logic).toMatch(/static func weekChartValues/);
    expect(mapa).toMatch(/HSTLogic\.weekChartValues/);
    // Con x numérico continuo, width .ratio deja las barras
    // invisibles: la categoría es el índice como texto.
    expect(mapa).toMatch(/BarMark\(\s*x: \.value\("Posición", String\(index\)\)/);
    expect(mapa).not.toMatch(/x: \.value\("Posición", index\)/);
    expect(mapa).toMatch(/AxisMarks\(values: values\.indices\.map \{ String\(\$0\) \}\)/);
    expect(logic).toMatch(/"rest"/);
    expect(mapa).toMatch(/legendDot\(color: \.teal, text: "Descanso"\)/);
  });
});
