// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  formatWeight,
  formatWeightInput,
  kgToUnit,
  parseWeightInput,
  unitToKg,
} from "../src/lib/hst.js";
import { QuestStateDto } from "../server/dtos.js";
import { QuestStore } from "../src/stores/QuestStore.js";
import { UiStore } from "../src/stores/UiStore.js";
import type { QuestState } from "../src/lib/types.js";

/*
 * Switch kg/libras (1 ene 2027): kg por defecto e independiente del
 * idioma; el switch del usuario manda. Los datos internos siguen en
 * kg canónicos y la conversión es solo de presentación/entrada.
 */

function questState(patch: Partial<QuestState> = {}): QuestState {
  return {
    profile: { name: "Stefano", variant: "full", negatives: true, decond: 12, cycle: 1 },
    exercises: [
      { id: "sq", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 },
    ],
    progress: { current: 0, completed: {}, checks: {} },
    xp: 0,
    weightLogs: [],
    phase: "training",
    regenStart: null,
    theme: "auto",
    weightUnit: "kg",
    createdAt: "2026-12-27T00:00:00.000Z",
    medals: {},
    stats: { tonnageKg: 0 },
    ...patch,
  };
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("conversor kg/lb", () => {
  test("1 kg = 2.20462 lb y vuelta sin deriva", () => {
    expect(kgToUnit(1, "lb")).toBeCloseTo(2.20462, 5);
    expect(unitToKg(2.20462, "lb")).toBeCloseTo(1, 5);
    expect(kgToUnit(60, "kg")).toBe(60);
    expect(unitToKg(60, "kg")).toBe(60);
  });

  test("mostrar: lb a la media libra, kg como siempre", () => {
    expect(formatWeight(60, "kg")).toBe("60");
    expect(formatWeight(62.5, "kg")).toBe("62,5");
    expect(formatWeight(62.5, "kg", "en")).toBe("62.5");
    // 60 kg = 132,277 lb -> 132,5
    expect(formatWeight(60, "lb")).toBe("132,5");
    expect(formatWeight(60, "lb", "en")).toBe("132.5");
    expect(formatWeight(2.5, "lb", "en")).toBe("5.5");
    expect(formatWeight(5, "lb", "en")).toBe("11");
  });

  test("campo editable: un decimal exacto, cero vacío", () => {
    expect(formatWeightInput(60, "lb", "en")).toBe("132.3");
    expect(formatWeightInput(60, "kg")).toBe("60");
    expect(formatWeightInput(0, "lb")).toBe("");
  });

  test("entrada: lb se guarda en kg con 2 decimales, coma o punto", () => {
    expect(parseWeightInput("132.3", "lb")).toBe(60.01);
    expect(parseWeightInput("132,3", "lb")).toBe(60.01);
    expect(parseWeightInput("78,5", "kg")).toBe(78.5);
    expect(Number.isNaN(parseWeightInput("abc", "lb"))).toBe(true);
  });
});

describe("preferencia persistente y sincronizada", () => {
  test("UiStore: kg por defecto, persiste y se relee", () => {
    const ui = new UiStore();
    expect(ui.weightUnit).toBe("kg");
    ui.setWeightUnit("lb");
    expect(window.localStorage.getItem("hst-quest:weight-unit")).toBe('"lb"');
    expect(new UiStore().weightUnit).toBe("lb");
  });

  test("QuestStore.setWeightUnit guarda en el estado de la cuenta", () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) })));
    const quest = new QuestStore();
    quest.state = questState();
    quest.setWeightUnit("lb");
    expect(quest.state.weightUnit).toBe("lb");
    // Los kg internos no se tocan al cambiar de unidad.
    expect(quest.state.exercises[0].rm15).toBe(60);
    quest.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  test("DTO: sin weightUnit entra kg, lb viaja, otro valor se rechaza", () => {
    const { weightUnit: _omit, ...legacy } = questState();
    expect(QuestStateDto.parse(legacy).weightUnit).toBe("kg");
    expect(QuestStateDto.parse(questState({ weightUnit: "lb" })).weightUnit).toBe("lb");
    expect(QuestStateDto.safeParse({ ...questState(), weightUnit: "stone" }).success).toBe(false);
  });
});

describe("iOS: switch e idioma al instante", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  test("idioma observable en AppState, sin AppStorage en la raíz", () => {
    const appState = read("ios/HSTQuest/AppState.swift");
    expect(appState).toMatch(/language = AppLocale\.stored/);
    expect(appState).toMatch(/func setLanguage/);
    const content = read("ios/HSTQuest/ContentView.swift");
    expect(content).toMatch(/\.environment\(\\\.locale, app\.locale\)/);
    expect(content).not.toMatch(/@AppStorage\("hst\.language"\)/);
    const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
    expect(ajustes).toMatch(/app\.setLanguage\(value\)/);
    // Ninguna vista lee el bundle/locale estáticos: todos leen el
    // observable, así TabView repinta sin reiniciar la app.
    for (const view of ["AjustesView", "MapaView", "MisionView", "HeroeView", "SetupView"]) {
      const source = read(`ios/HSTQuest/Views/${view}.swift`);
      expect(source).not.toMatch(/bundle: \.hstLocalized/);
      expect(source).not.toMatch(/locale: \.app/);
    }
  });

  test("switch kg/lb segmentado en Ajustes y Setup, kg por defecto", () => {
    const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
    expect(ajustes).toMatch(/weightUnitCard/);
    expect(ajustes).toMatch(/\.pickerStyle\(\.segmented\)/);
    const setup = read("ios/HSTQuest/Views/SetupView.swift");
    expect(setup).toMatch(/Unidad de peso/);
    const model = read("ios/HSTQuest/Models/WeightUnit.swift");
    expect(model).toMatch(/2\.20462/);
    const appState = read("ios/HSTQuest/AppState.swift");
    expect(appState).toMatch(/var weightUnit: WeightUnit/);
    expect(appState).toMatch(/adoptWeightUnitFromQuest/);
  });

  test("Picker kg/lb con @Bindable, sin Binding no aislado (build Xcode)", () => {
    // Xcode: «Main actor-isolated property 'weightUnit' can not be
    // referenced from a nonisolated context». Las clausuras de un
    // Binding(get:set:) a mano no están aisladas al actor
    // principal; el patrón Apple para Observation es @Bindable y
    // enlazar directo con $app.weightUnit.
    for (const view of ["AjustesView", "SetupView"]) {
      const source = read(`ios/HSTQuest/Views/${view}.swift`);
      expect(source).toMatch(/@Bindable var app = app/);
      expect(source).toMatch(/Picker\("Unidad de peso", selection: \$app\.weightUnit\)/);
      expect(source).not.toMatch(/get: \{ app\.weightUnit \}/);
      expect(source).toMatch(/app\.setWeightUnit\(newUnit\)/);
    }
    // Consola Xcode limpia: ninguna vista con glassEffect entra
    // desplazándose (.move la hace nacer con altura cero y el
    // cristal se actualiza varias veces por frame); solo fundido.
    const content = read("ios/HSTQuest/ContentView.swift");
    expect(content).not.toMatch(/\.move\(edge: \.bottom\)/);
    const mision = read("ios/HSTQuest/Views/MisionView.swift");
    expect(mision).not.toMatch(/\.move\(edge: \.top\)/);
  });

  test("ninguna clausura no aislada lee AppState (build Xcode)", () => {
    // Tras v1.11.4 Xcode seguía fallando en saveButton: la
    // función anidada dentro de compactMap leía app.weightUnit.
    // map/compactMap no están aislados al actor principal: el
    // valor se captura antes de la clausura en todo iOS.
    const views = ["AjustesView", "SetupView", "HeroeView", "MapaView", "MisionView"];
    for (const view of views) {
      const source = read(`ios/HSTQuest/Views/${view}.swift`);
      for (const line of source.split("\n")) {
        if (/\.(map|compactMap)\s*\{/.test(line)) {
          expect(line).not.toMatch(/\{[^}]*\bapp\.(weightUnit|language|locale|localizedBundle|sessions|quest|user)\b/);
        }
      }
    }
    const ajustes = read("ios/HSTQuest/Views/AjustesView.swift");
    expect(ajustes).toMatch(/let unit = app\.weightUnit\n            let exercises = drafts\.compactMap/);
    expect(ajustes).not.toMatch(/func kg\(_ text: String\) -> Double \{\n\s+app\.weightUnit/);
    const setup = read("ios/HSTQuest/Views/SetupView.swift");
    expect(setup).toMatch(/let unit = app\.weightUnit\n        func kg/);
    // Consola Xcode: BarMark sin ancho avisa «Falling back to a
    // fixed dimension size for a mark»; ancho explícito en Mapa.
    const mapa = read("ios/HSTQuest/Views/MapaView.swift");
    expect(mapa).toMatch(/BarMark\([\s\S]*?width: \.ratio\(0\.62\)/);
  });

  test("la rejilla de medallas interpola cantidad y unidad (build web)", () => {
    // Sin opciones, el t() tipado de la descripción de Tonelaje no
    // compila y el despliegue de develop falla: la rejilla debe
    // pasar amount/unit igual que el detalle de medalla.
    const medals = read("src/components/Medals.tsx");
    const grid = medals.slice(medals.indexOf("export function MedalsGrid"));
    expect(grid).toMatch(/amount: formatWeight\(10000, ui\.weightUnit/);
    expect(grid).toMatch(/unit: ui\.weightUnit/);
  });

  test("catálogo iOS con la unidad de peso en ES/EN", () => {
    const catalog = read("ios/HSTQuest/Localizable.xcstrings");
    expect(catalog).toContain('"Unidad de peso"');
    expect(catalog).toContain('"Weight unit"');
  });
});
