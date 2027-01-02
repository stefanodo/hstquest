import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("gráficos Semana/Ciclo reaniman al cambiar de vista", () => {
  test("iOS: BarsChartView con estado propio, recreado por .id(chart)", () => {
    const mapa = read("ios/HSTQuest/Views/MapaView.swift");
    // El padre recrea el gráfico en cada cambio de pestaña.
    expect(mapa).toContain(".id(chart)");
    expect(mapa).toContain("BarsChartView(");
    // El flag de animación vive en la vista de barras, no en
    // MapaView: si viviera en el padre solo animaría al cargar.
    const bars = mapa.slice(mapa.indexOf("private struct BarsChartView"));
    expect(bars).toContain("@State private var chartAnimated = false");
    expect(bars).toContain("AppMotion.chart(reduceMotion: reduceMotion)");
    expect(bars).not.toContain("guard !chartAnimated");
    const parent = mapa.slice(0, mapa.indexOf("private struct BarsChartView"));
    expect(parent).not.toContain("chartAnimated");
  });

  test("web: el efecto de animación depende de chart y reinicia", () => {
    const widget = read("src/components/ActivityWidget.tsx");
    expect(widget).toContain("animatedChart === chart");
    expect(widget).not.toContain("setAnimate(false)");
    expect(widget).toContain("}, [chart]);");
    const css = read("src/styles.css");
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.bar\{transition:none\}\}/);
    // Peso web también reanima: curva que se dibuja al remontar
    // con key={chart}, como Semana/Ciclo.
    expect(widget).toContain('key={chart}');
    expect(widget).toContain("pathLength={1}");
    expect(css).toContain("@keyframes line-draw");
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.line-chart \.line/);
  });
});
