import { test } from "vitest";
import assert from "node:assert/strict";
import * as HST from "../src/lib/hst.ts";
import { QuestStateDto } from "../server/dtos.ts";

const bench = { id: "b", name: "Press banca", group: "upper" as const, sets: 2, rm15: 40, rm10: 50, rm5: 50 };

test("Pro habitual: meta a inicio, escalera 70→100 por bloque", () => {
  const s = HST.sessionsOf({ variant: "full", negatives: false, boostPercent: 0 });
  assert.deepEqual(s.slice(0, 6).map((x) => x.pct), [70, 76, 82, 88, 94, 100]);
});

test("Boost +20: inicio a meta, día 1 peso habitual y final +20%", () => {
  const s = HST.sessionsOf({ variant: "full", negatives: false, boostPercent: 20 });
  assert.equal(s[0].pct, 100);
  assert.equal(HST.kgFor(bench, s[0]), 40);
  assert.equal(s[s.length - 1].pct, 120);
  assert.equal(HST.kgFor(bench, s[s.length - 1]), 60);
  assert.ok(s.every((x, i) => i === 0 || x.pct > s[i - 1].pct));
});

test("Boost +10: final del ciclo +10%, nunca más del 20%", () => {
  const s = HST.sessionsOf({ variant: "short", negatives: false, boostPercent: 10 });
  assert.equal(s[0].pct, 100);
  assert.equal(s[s.length - 1].pct, 110);
  const bad = HST.sessionsOf({ variant: "full", negatives: false, boostPercent: 30 as never });
  assert.equal(bad[0].pct, 70);
});

test("DTO acepta 0/10/20 y rechaza más del 20%", () => {
  const base = {
    profile: { name: "Héroe", variant: "full", negatives: false, decond: 12, cycle: 1, boostPercent: 20 },
    exercises: [bench], progress: { current: 0, completed: {}, checks: {} },
    xp: 0, weightLogs: [], phase: "training", regenStart: null, theme: "auto",
    createdAt: new Date().toISOString(),
  };
  assert.equal(QuestStateDto.parse(base).profile.boostPercent, 20);
  assert.throws(() => QuestStateDto.parse({ ...base, profile: { ...base.profile, boostPercent: 30 } }));
});

test("Boost: solo 15RM, 10/5RM intuidos HST (8→10→12)", () => {
  assert.deepEqual(HST.inferredBoostRms(8), { rm10: 10, rm5: 12 });
  const out = HST.normalizeExercises(
    [{ name: "Hombro", group: "upper", sets: 3, rm15: 8, rm10: "", rm5: "" }],
    () => "h", 20
  );
  assert.deepEqual([out[0].rm15, out[0].rm10, out[0].rm5], [8, 10, 12]);
  // Desarrollo sigue exigiendo los tres campos.
  assert.equal(HST.normalizeExercises(
    [{ name: "Hombro", group: "upper", sets: 3, rm15: 8, rm10: "", rm5: "" }],
    () => "h", 0
  ).length, 0);
});

test("Boost por defecto al crear mapa y Pro expertos personalizable", async () => {
  const { readFileSync } = await import("node:fs");
  const setup = readFileSync(new URL("../src/pages/SetupPage.tsx", import.meta.url), "utf8");
  assert.match(setup, /boostPercent: 10/);
  const es = readFileSync(new URL("../src/i18n/locales/es/app.ts", import.meta.url), "utf8");
  assert.match(es, /modeDevelopment: "Pro"/);
  assert.match(es, /Boost Performance \(por defecto\)/);
});

test("mensaje de inicio: Boost sesión 1 al 100%, Pro al 70%", async () => {
  assert.equal(HST.firstSessionPercent(10), 100);
  assert.equal(HST.firstSessionPercent(20), 100);
  assert.equal(HST.firstSessionPercent(0), 70);
  assert.equal(HST.firstSessionPercent(undefined), 70);
  assert.equal(HST.firstSessionPercent(30), 70);
  const { readFileSync } = await import("node:fs");
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  // El texto no viene del backend: se compone en front/iOS con el
  // porcentaje según método, en ES y EN.
  assert.match(read("../src/i18n/locales/es/app.ts"), /sesión 1 al \{\{percent\}\}%/);
  assert.match(read("../src/i18n/locales/en/app.ts"), /session 1 at \{\{percent\}\}%/);
  assert.match(read("../src/pages/SetupPage.tsx"), /firstSessionPercent\(d\.boostPercent\)/);
  assert.match(read("../src/pages/RoutineSharePage.tsx"), /firstSessionPercent\(state\.profile\.boostPercent\)/);
  assert.match(read("../ios/HSTQuest/Models/HSTLogic.swift"), /static func firstSessionPercent/);
  assert.match(read("../ios/HSTQuest/AppState.swift"), /firstSessionPercent\(boostPercent: boostPercent\)/);
  assert.match(read("../ios/HSTQuest/Localizable.xcstrings"), /Adventure created\. First mission: session 1 at %lld%\./);
});

test("indicador de modo en Mapa (junto a la racha) y Misión (tras Bloque x)", async () => {
  assert.equal(HST.modeLabel(10), "Boost 10%");
  assert.equal(HST.modeLabel(20), "Boost 20%");
  assert.equal(HST.modeLabel(0), "Pro");
  assert.equal(HST.modeLabel(undefined), "Pro");
  const { readFileSync } = await import("node:fs");
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.match(read("../src/pages/MapaPage.tsx"), /modeLabel\(state\.profile\.boostPercent\)/);
  assert.match(read("../src/pages/MisionPage.tsx"), /mision\.eyebrow.*modeLabel\(state\.profile\.boostPercent\)/);
  assert.match(read("../ios/HSTQuest/Models/HSTLogic.swift"), /static func modeLabel/);
  assert.match(read("../ios/HSTQuest/Views/MapaView.swift"), /HSTLogic\.modeLabel\(boostPercent: app\.quest\?\.profile\.boostPercent\)/);
  assert.match(read("../ios/HSTQuest/Views/MisionView.swift"), /HSTLogic\.modeLabel\(boostPercent: app\.quest\?\.profile\.boostPercent\)/);
});

test("paridad web/iOS Boost +20 sesión 2: 100,9% y kilos idénticos", async () => {
  // Caso de Stefano (1 ene 2027): Bloque 1, Sesión 2 de 24, Boost 20%.
  // Web mostraba 100.9% (40,5/70,5 kg) e iOS 10,9% (4,5/7,5 kg):
  // en Swift faltaban paréntesis y el redondeo a un decimal dividía
  // también el 100 inicial: (100 + 0,87×10)/10 = 10,9.
  const s = HST.sessionsOf({ variant: "full", negatives: false, boostPercent: 20 });
  assert.equal(s[1].pct, 100.9);
  assert.equal(HST.kgFor(bench, s[1]), 40.5);
  assert.equal(HST.kgFor({ ...bench, rm15: 70 }, s[1]), 70.5);
  const { readFileSync } = await import("node:fs");
  const swift = readFileSync(
    new URL("../ios/HSTQuest/Models/HSTLogic.swift", import.meta.url), "utf8"
  );
  assert.match(
    swift,
    /\(\(100 \+ boost \* Double\(idx\) \/ Double\(max\(1, total - 1\)\)\) \* 10\)\.rounded\(\) \/ 10/
  );
  assert.doesNotMatch(swift, /\(100 \+ boost \* Double\(idx\)[^)]*\) \* 10\)\.rounded/);
});
