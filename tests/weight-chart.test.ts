import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("gráfico de Peso: curva compartida Mapa/Héroe", () => {
  test("iOS Mapa y Héroe reutilizan WeightChartView de línea/área, sin barras de peso", () => {
    const mapa = read("ios/HSTQuest/Views/MapaView.swift");
    const heroe = read("ios/HSTQuest/Views/HeroeView.swift");
    const chart = read("ios/HSTQuest/Views/WeightChartView.swift");

    expect(mapa).toMatch(/if chart == "peso" \{\s+WeightChartView\(/);
    expect(mapa).toContain("logs: quest.weightLogs");
    expect(mapa).toContain("unit: app.weightUnit");
    expect(mapa).not.toContain("normalizeFromMin");
    expect(heroe).toContain("WeightChartView(");
    expect(heroe).toContain("logs: app.quest?.weightLogs ?? []");
    expect(heroe).toContain("unit: app.weightUnit");

    expect(chart).toContain("AreaMark(");
    expect(chart).toContain("LineMark(");
    expect(chart).toContain("PointMark(");
    expect(chart).toContain(".foregroundStyle(.teal)");
    expect(chart).toContain("unit.displayValue(kg: log.kg)");
    expect(chart).not.toContain("BarMark(");

    // Semana y Ciclo conservan sus barras; solo Peso cambia.
    expect(mapa).toContain("BarMark(");
    expect(mapa).toContain("weekChartValues");
    expect(mapa).toContain("cycleValues(quest: quest)");
  });

  test("web Mapa y Héroe comparten la curva turquesa suave de iOS con kg/lb", () => {
    const widget = read("src/components/ActivityWidget.tsx");
    const heroe = read("src/pages/HeroePage.tsx");
    const line = "state.weightLogs.map((w) => kgToUnit(w.kg, ui.weightUnit))";

    expect(widget).toContain(`<LineChart vals={${line}} unit={ui.weightUnit} />`);
    expect(heroe).toContain(`<LineChart vals={${line}} unit={ui.weightUnit} />`);
    expect(widget).toContain("Catmull-Rom");
    expect(widget).toContain('<path className="line" d={line} pathLength={1} />');
    expect(widget).toContain('<path className="area"');
    const css = read("src/styles.css");
    expect(css).toContain(".line-chart .line{fill:none;stroke:#14b8a6");
    expect(css).toContain(".line-chart .area{fill:rgba(20,184,166,.18)");
    expect(css).toContain(".line-chart circle{fill:var(--text)");
  });

  test("iOS anima entradas, anillos y gráficos sin animar layout del cristal", () => {
    const glass = read("ios/HSTQuest/Views/Glass.swift");
    const mapa = read("ios/HSTQuest/Views/MapaView.swift");
    const chart = read("ios/HSTQuest/Views/WeightChartView.swift");

    expect(glass).toContain("static func entrance(reduceMotion: Bool");
    expect(glass).toContain("static func chart(reduceMotion: Bool)");
    expect(glass).toContain("struct EntranceModifier: ViewModifier");
    expect(glass).toContain(".offset(y: appeared || reduceMotion ? 0 : 12)");
    expect(glass).toContain(".contentTransition(.numericText())");
    for (const view of ["MapaView", "MisionView", "HeroeView", "AjustesView"]) {
      expect(read(`ios/HSTQuest/Views/${view}.swift`)).toContain(".pageEntrance()");
    }
    expect(mapa).toContain(".transition(.opacity.combined(with: .scale");
    expect(mapa).toContain("AppMotion.chart(reduceMotion: reduceMotion)");
    expect(mapa).toContain("currentPulse");
    expect(chart).toContain("AppMotion.chart(reduceMotion: reduceMotion)");
    expect(chart).toContain("accessibilityReduceMotion");
    // Sin deriva del fondo tras el cristal: eso sí recalcularía
    // Liquid Glass en cada frame.
    expect(glass).not.toContain("repeatForever(autoreverses: true)");
  });
});
