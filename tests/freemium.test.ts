/*
 * Tests del paywall freemium simulado (HST Quest Plus): el método
 * gratis para siempre, el corte tras el primer ciclo, la simulación
 * apagada por defecto y su espejo iOS.
 */
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FREE_FOREVER,
  PLUS_FEATURES,
  PLUS_MONTHLY_EUR,
  PLUS_TRIAL_DAYS,
  PLUS_YEARLY_EUR,
  hasPlusHistory,
  isPlusMember,
  plusAccess,
} from "../src/lib/freemium";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("Plus guarda la historia, nunca el método: cuatro funciones y precio propuesto", () => {
  assert.deepEqual(
    PLUS_FEATURES.map((f) => f.id),
    ["archive", "planner", "photo-lab", "stats"]
  );
  assert.equal(PLUS_MONTHLY_EUR, 5.99);
  assert.equal(PLUS_YEARLY_EUR, 39.99);
  assert.equal(PLUS_TRIAL_DAYS, 14);
  assert.match(FREE_FOREVER, /gratis para siempre/);
  assert.match(FREE_FOREVER, /Apple Health/);
  assert.match(FREE_FOREVER, /doce medallas/);
});

test("la historia llega al terminar el primer ciclo, no antes", () => {
  // Ciclo 1 en curso: aún no hay corte.
  assert.equal(
    hasPlusHistory({ cycle: 1, completed: 17, totalSessions: 18, phase: "training" }),
    false
  );
  // Ciclo 1 completo en regeneración: el corte duele aquí.
  assert.equal(
    hasPlusHistory({ cycle: 1, completed: 18, totalSessions: 18, phase: "regen" }),
    true
  );
  // Ciclo 2 empezado: historia seguro, aunque no haya sesiones aún.
  assert.equal(
    hasPlusHistory({ cycle: 2, completed: 0, totalSessions: 18, phase: "training" }),
    true
  );
});

test("simulación apagada es la app de hoy; encendida corta y Plus desbloquea", () => {
  assert.equal(plusAccess("off", true), "hidden");
  assert.equal(plusAccess("off", false), "hidden");
  assert.equal(plusAccess("free", true), "locked");
  assert.equal(plusAccess("free", false), "unlocked");
  assert.equal(plusAccess("plus", true), "unlocked");
  assert.equal(plusAccess("plus", false), "unlocked");
  // Distintivo Plus junto a la foto: solo quien es Plus lo lleva.
  assert.equal(isPlusMember("plus"), true);
  assert.equal(isPlusMember("free"), false);
  assert.equal(isPlusMember("off"), false);
});

test("web: interruptor en Ajustes apagado por defecto y paywall en Héroe", () => {
  const ui = read("src/stores/UiStore.ts");
  assert.match(ui, /freemiumMode: FreemiumMode = readPref<FreemiumMode>\(FREEMIUM_KEY, FREEMIUM_MODES, "off"\)/);
  const paywall = read("src/components/PlusPaywall.tsx");
  assert.match(paywall, /Encender la simulación freemium/);
  assert.match(paywall, /Simular Plus \(sin cobro\)/);
  assert.match(paywall, /Tu historia/);
  assert.match(read("src/pages/AjustesPage.tsx"), /<PlusSettingsCard \/>/);
  assert.match(read("src/pages/HeroePage.tsx"), /<PlusHistorySection \/>/);
  // Distintivo en la foto compartida: Ajustes, Mapa y Héroe lo heredan.
  const avatar = read("src/components/HeroAvatar.tsx");
  assert.match(avatar, /isPlusMember\(ui\.freemiumMode\)/);
  assert.match(avatar, /className="plus-badge"/);
  assert.match(read("src/styles.css"), /\.plus-badge\{/);
});

test("iOS espejo: misma lógica, UserDefaults apagado por defecto y mismas pantallas", () => {
  const logic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(logic, /plusMonthlyEur = 5\.99/);
  assert.match(logic, /plusYearlyEur = 39\.99/);
  assert.match(logic, /func hasPlusHistory/);
  assert.match(logic, /func plusAccess/);
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /freemium-simulation/);
  assert.match(app, /\? \(storedMode \?\? "off"\) : "off"/);
  const views = read("ios/HSTQuest/Views/PlusViews.swift");
  assert.match(views, /Encender la simulación freemium/);
  assert.match(views, /Simular Plus \(sin cobro\)/);
  assert.match(read("ios/HSTQuest/Views/AjustesView.swift"), /PlusSettingsCard\(\)/);
  assert.match(read("ios/HSTQuest/Views/HeroeView.swift"), /PlusHistorySection\(\)/);
  const swiftTests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(swiftTests, /freemiumSimuladoCortaTrasElPrimerCiclo/);
  // Distintivo iOS espejo: AvatarView lo pinta y las tres pantallas
  // con foto lo activan solo en modo Plus.
  assert.match(logic, /func isPlusMember/);
  assert.match(read("ios/HSTQuest/Views/Glass.swift"), /showsPlusBadge/);
  for (const view of ["AjustesView", "MapaView", "HeroeView"]) {
    assert.match(
      read(`ios/HSTQuest/Views/${view}.swift`),
      /showsPlusBadge: HSTLogic\.isPlusMember\(mode: app\.freemiumMode\)/
    );
  }
  assert.match(swiftTests, /isPlusMember\(mode: "plus"\)/);
});
