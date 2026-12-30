/*
 * Tests de la lógica pura de HST Quest (src/lib/hst.ts).
 * Vitest:                 npm test
 * Cobertura (v8):         npm run coverage
 */
import { test } from "vitest";
import assert from "node:assert/strict";
import * as HST from "../src/lib/hst.ts";

const full = { variant: "full", negatives: false, decond: 12, cycle: 1 };
const fullNeg = { variant: "full", negatives: true, decond: 12, cycle: 1 };
const short = { variant: "short", negatives: false, decond: 12, cycle: 1 };
const shortNeg = { variant: "short", negatives: true, decond: 12, cycle: 1 };
const bench = { id: "b", name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5 };
const squat = { id: "s", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 };

/* ---------- Bloques y sesiones del ciclo ---------- */

test("variante completa: bloques 15/10/5 y 18 sesiones", () => {
  assert.deepEqual(HST.blocksOf(full).map((b) => b.reps), [15, 10, 5]);
  assert.equal(HST.sessionsOf(full).length, 18);
});

test("variante completa con negativas: 4 bloques y 24 sesiones", () => {
  const blocks = HST.blocksOf(fullNeg);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[3].neg, true);
  assert.equal(blocks[3].reps, 5);
  assert.equal(HST.sessionsOf(fullNeg).length, 24);
});

test("variante corta: bloques 10/5 y 12 sesiones", () => {
  assert.deepEqual(HST.blocksOf(short).map((b) => b.reps), [10, 5]);
  assert.equal(HST.sessionsOf(short).length, 12);
});

test("variante corta con negativas: 18 sesiones, negativas al final", () => {
  const sessions = HST.sessionsOf(shortNeg);
  assert.equal(sessions.length, 18);
  assert.ok(sessions.slice(0, 12).every((s) => !s.neg));
  assert.ok(sessions.slice(12).every((s) => s.neg && s.reps === 5));
});

test("sin variante reconocida se usa el ciclo completo", () => {
  assert.equal(HST.sessionsOf({}).length, 18);
  assert.equal(HST.sessionsOf(null).length, 18);
});

test("cada bloque tiene 6 sesiones con la escalera 70→100%", () => {
  const sessions = HST.sessionsOf(fullNeg);
  for (let block = 0; block < 4; block++) {
    const inBlock = sessions.filter((s) => s.block === block);
    assert.equal(inBlock.length, 6);
    assert.deepEqual(inBlock.map((s) => s.pct), [70, 76, 82, 88, 94, 100]);
    assert.deepEqual(inBlock.map((s) => s.step), [0, 1, 2, 3, 4, 5]);
  }
  assert.deepEqual(HST.LADDER, [70, 76, 82, 88, 94, 100]);
});

test("los índices son consecutivos y el jefe es la sesión 6 de cada bloque", () => {
  const sessions = HST.sessionsOf(fullNeg);
  sessions.forEach((s, i) => assert.equal(s.idx, i));
  assert.deepEqual(
    sessions.filter((s) => s.isBoss).map((s) => s.idx),
    [5, 11, 17, 23]
  );
  assert.ok(sessions.filter((s) => s.isBoss).every((s) => s.pct === 100));
});

test("etiquetas de bloque y jefe según repeticiones y negativas", () => {
  const blocks = HST.blocksOf(fullNeg);
  assert.equal(blocks[0].label, "15 repeticiones");
  assert.equal(blocks[0].boss, "Jefe 15RM");
  assert.equal(blocks[3].label, "Negativas excéntricas");
  assert.equal(blocks[3].boss, "Jefe Negativas");
});

/* ---------- Kilos: escalera, RM y redondeo a discos ---------- */

test("escalera exacta: 70% de 40 kg son 28 kg", () => {
  const first = HST.sessionsOf(full)[0];
  assert.equal(first.pct, 70);
  assert.equal(HST.kgFor(bench, first), 28);
});

test("la sesión jefe carga el RM exacto del bloque", () => {
  const sessions = HST.sessionsOf(full);
  assert.equal(HST.kgFor(bench, sessions[5]), 40); // Jefe 15RM
  assert.equal(HST.kgFor(bench, sessions[11]), 50); // Jefe 10RM
  assert.equal(HST.kgFor(bench, sessions[17]), 62.5); // Jefe 5RM
  assert.equal(HST.kgFor(squat, sessions[17]), 90);
});

test("cada bloque usa su propio RM (15/10/5)", () => {
  assert.equal(HST.rmOf(bench, 15), 40);
  assert.equal(HST.rmOf(bench, 10), 50);
  assert.equal(HST.rmOf(bench, 5), 62.5);
  const sessions = HST.sessionsOf(full);
  assert.equal(HST.kgFor(bench, sessions[6]), 35); // 70% del 10RM
  assert.equal(HST.kgFor(bench, sessions[12]), 44); // 70% del 5RM (43,75 → 44)
});

test("el bloque de negativas carga sobre el 5RM", () => {
  const sessions = HST.sessionsOf(fullNeg);
  assert.equal(HST.kgFor(bench, sessions[18]), 44); // 70% del 5RM
  assert.equal(HST.kgFor(bench, sessions[23]), 62.5); // Jefe Negativas = 5RM
});

test("los kilos suben en cada escalón de la escalera", () => {
  const sessions = HST.sessionsOf(full).slice(0, 6);
  const kg = sessions.map((s) => HST.kgFor(squat, s));
  assert.deepEqual(kg, [42, 45.5, 49, 53, 56.5, 60]);
  for (let i = 1; i < kg.length; i++) assert.ok(kg[i] > kg[i - 1]);
});

test("roundKg redondea a discos de 0,5 kg", () => {
  assert.equal(HST.roundKg(28), 28);
  assert.equal(HST.roundKg(28.24), 28);
  assert.equal(HST.roundKg(28.25), 28.5);
  assert.equal(HST.roundKg(28.26), 28.5);
  assert.equal(HST.roundKg(43.75), 44);
  assert.equal(HST.roundKg(0), 0);
});

test("fmt usa coma decimal española", () => {
  assert.equal(HST.fmt(62.5), "62,5");
  assert.equal(HST.fmt(28), "28");
  assert.equal(HST.fmt(28.26), "28,3");
});

/* ---------- XP y niveles ---------- */

test("XP: 100 por sesión normal y 250 por jefe RM", () => {
  const sessions = HST.sessionsOf(full);
  assert.equal(HST.xpForSession(sessions[0]), 100);
  assert.equal(HST.xpForSession(sessions[5]), 250);
  assert.equal(HST.xpForSession(null), 100);
});

test("un ciclo completo suma el XP esperado", () => {
  const total = (profile) =>
    HST.sessionsOf(profile).reduce((acc, s) => acc + HST.xpForSession(s), 0);
  assert.equal(total(full), 15 * 100 + 3 * 250);
  assert.equal(total(fullNeg), 20 * 100 + 4 * 250);
  assert.equal(total(short), 10 * 100 + 2 * 250);
});

test("nivel 1 hasta 299 XP; a 300 XP empieza el nivel 2", () => {
  assert.deepEqual(HST.levelOf(0), { level: 1, into: 0, need: 300, pct: 0 });
  assert.equal(HST.levelOf(299).level, 1);
  assert.equal(HST.levelOf(299).into, 299);
  const lvl2 = HST.levelOf(300);
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.into, 0);
  assert.equal(lvl2.need, 405); // 300 × 1,35
});

test("cada nivel pide un 35% más que el anterior", () => {
  assert.equal(HST.levelOf(300 + 404).level, 2);
  const lvl3 = HST.levelOf(300 + 405);
  assert.equal(lvl3.level, 3);
  assert.equal(lvl3.need, 547); // round(405 × 1,35)
  assert.equal(HST.levelOf(300 + 405 + 547).level, 4);
});

test("el porcentaje del nivel va de 0 a 100 sin pasarse", () => {
  assert.equal(HST.levelOf(150).pct, 50);
  assert.ok(HST.levelOf(299).pct < 100);
  assert.ok(HST.levelOf(100000).pct <= 100);
  assert.ok(HST.levelOf(100000).level > 5);
});

/* ---------- Desacondicionamiento y regeneración ---------- */

test("clampDecond limita los días al rango 9–14 del método", () => {
  assert.equal(HST.clampDecond(8), 9);
  assert.equal(HST.clampDecond(9), 9);
  assert.equal(HST.clampDecond(12), 12);
  assert.equal(HST.clampDecond(14), 14);
  assert.equal(HST.clampDecond(15), 14);
  assert.equal(HST.clampDecond(30), 14);
});

test("clampDecond redondea y usa 12 días si el valor no es válido", () => {
  assert.equal(HST.clampDecond(11.6), 12);
  assert.equal(HST.clampDecond("10"), 10);
  assert.equal(HST.clampDecond(NaN), 12);
  assert.equal(HST.clampDecond(undefined), 12);
});

test("regenStatus: al empezar quedan todos los días y 0% transcurrido", () => {
  const start = new Date(2026, 11, 27, 12, 0, 0);
  const status = HST.regenStatus(start.toISOString(), 12, start);
  assert.equal(status.total, 12);
  assert.equal(status.left, 12);
  assert.equal(status.pct, 0);
  assert.equal(status.done, false);
});

test("regenStatus: a mitad de la regeneración queda la mitad", () => {
  const start = new Date(2026, 11, 27, 12, 0, 0);
  const half = new Date(start.getTime() + 6 * 864e5);
  const status = HST.regenStatus(start.toISOString(), 12, half);
  assert.equal(status.left, 6);
  assert.equal(status.pct, 50);
  assert.equal(status.done, false);
});

test("regenStatus: al cumplir los días la regeneración termina", () => {
  const start = new Date(2026, 11, 27, 12, 0, 0);
  const end = new Date(start.getTime() + 12 * 864e5);
  const status = HST.regenStatus(start.toISOString(), 12, end);
  assert.equal(status.left, 0);
  assert.equal(status.pct, 100);
  assert.equal(status.done, true);
  const after = HST.regenStatus(start.toISOString(), 12, new Date(end.getTime() + 5 * 864e5));
  assert.equal(after.left, 0);
  assert.equal(after.pct, 100);
});

test("regenStatus respeta los límites 9–14 aunque el perfil traiga otro valor", () => {
  const start = new Date(2026, 11, 27, 12, 0, 0);
  assert.equal(HST.regenStatus(start.toISOString(), 30, start).total, 14);
  assert.equal(HST.regenStatus(start.toISOString(), 3, start).total, 9);
});

/* ---------- Reinicio de ciclo: +2,5 / +5 kg ---------- */

test("tren superior sube +2,5 kg en todos los máximos", () => {
  const next = HST.bumpExercise(bench);
  assert.deepEqual([next.rm15, next.rm10, next.rm5], [42.5, 52.5, 65]);
});

test("tren inferior sube +5 kg en todos los máximos", () => {
  const next = HST.bumpExercise(squat);
  assert.deepEqual([next.rm15, next.rm10, next.rm5], [65, 80, 95]);
});

test("un ejercicio a peso corporal (RM a 0) no sube kilos", () => {
  const pullUps = { id: "d", name: "Dominadas", group: "upper", sets: 2, rm15: 0, rm10: 0, rm5: 0 };
  const next = HST.bumpExercise(pullUps);
  assert.deepEqual([next.rm15, next.rm10, next.rm5], [0, 0, 0]);
});

test("solo suben los máximos con carga; los de peso corporal quedan", () => {
  const mixed = { id: "f", name: "Fondos", group: "upper", sets: 2, rm15: 0, rm10: 10, rm5: 20 };
  const next = HST.bumpExercise(mixed);
  assert.deepEqual([next.rm15, next.rm10, next.rm5], [0, 12.5, 22.5]);
});

test("bumpExercise no muta el ejercicio original y conserva sus datos", () => {
  const next = HST.bumpExercise(bench);
  assert.equal(bench.rm15, 40);
  assert.equal(next.id, "b");
  assert.equal(next.name, "Press banca");
  assert.equal(next.sets, 2);
  assert.notEqual(next, bench);
});

test("nextCycleExercises aplica la subida a toda la rutina", () => {
  const next = HST.nextCycleExercises([bench, squat]);
  assert.equal(next[0].rm5, 65);
  assert.equal(next[1].rm5, 95);
  assert.deepEqual(HST.nextCycleExercises([]), []);
  assert.deepEqual(HST.nextCycleExercises(null), []);
});

test("tras dos reinicios la subida se acumula", () => {
  const twice = HST.nextCycleExercises(HST.nextCycleExercises([bench, squat]));
  assert.equal(twice[0].rm15, 45);
  assert.equal(twice[1].rm15, 70);
});

test("softResetState vuelve prístino al bloque 1 conservando configuración y máximos", () => {
  const state = {
    profile: { name: "Stefano", variant: "short" as const, negatives: true, decond: 10, cycle: 4 },
    exercises: [bench, squat],
    progress: {
      current: 17,
      completed: { 0: { date: "2026-12-20T10:00:00.000Z", xp: 100 } },
      checks: { 17: { b: [true, true] } },
    },
    xp: 2750,
    weightLogs: [{ date: "2026-12-20T10:00:00.000Z", kg: 78.5 }],
    phase: "regen",
    regenStart: "2026-12-25T10:00:00.000Z",
    theme: "dark" as const,
    createdAt: "2026-01-01T10:00:00.000Z",
    medals: { "primera-mision": { earnedAt: "2026-12-20T10:00:00.000Z" } },
    stats: { tonnageKg: 12345 },
  };
  const next = HST.softResetState(state, new Date("2026-12-27T20:38:00.000Z"));
  // Conserva héroe, configuración, ejercicios/máximos y apariencia.
  assert.deepEqual(next.profile, { ...state.profile, cycle: 1, cycleStartDate: HST.localDateKey(new Date("2026-12-27T20:38:00.000Z")) });
  assert.deepEqual(next.exercises, state.exercises);
  assert.notEqual(next.exercises[0], bench);
  assert.equal(next.theme, "dark");
  // Limpia progreso, XP/nivel/medallas/racha derivados, peso e historial.
  assert.deepEqual(next.progress, { current: 0, completed: {}, checks: {} });
  assert.equal(next.xp, 0);
  assert.equal(HST.levelOf(next.xp).level, 1);
  assert.ok(HST.medalsFor(next.profile, next.progress.completed, 0).every((m) => !m.got));
  // El registro de medallas y el tonelaje también se borran.
  assert.deepEqual(next.medals, {});
  assert.deepEqual(next.stats, { tonnageKg: 0 });
  assert.deepEqual(next.weightLogs, []);
  assert.equal(next.phase, "training");
  assert.equal(next.regenStart, null);
  assert.equal(next.createdAt, "2026-12-27T20:38:00.000Z");
  // No muta el estado original.
  assert.equal(state.profile.cycle, 4);
  assert.equal(state.xp, 2750);
});

/* ---------- Normalización de ejercicios del borrador ---------- */

test("normalizeExercises convierte kilos a número y recorta el nombre", () => {
  const out = HST.normalizeExercises(
    [{ id: "x", name: "  Remo  ", group: "upper", sets: "3", rm15: "35", rm10: "45.5", rm5: 55 }],
    () => "nuevo"
  );
  assert.deepEqual(out, [
    { id: "x", name: "Remo", group: "upper", sets: 3, rm15: 35, rm10: 45.5, rm5: 55, order: 0 }
  ]);
});

test("normalizeExercises descarta ejercicios sin nombre o sin máximos", () => {
  const out = HST.normalizeExercises(
    [
      { name: "", group: "upper", sets: 2, rm15: 10, rm10: 10, rm5: 10 },
      { name: "Curl", group: "upper", sets: 2, rm15: "", rm10: 20, rm5: 25 },
      { name: "Curl", group: "upper", sets: 2, rm15: 15, rm10: 0, rm5: 25 },
      { name: "Curl", group: "upper", sets: 2, rm15: 15, rm10: 20, rm5: 25 }
    ],
    () => "id-1"
  );
  assert.equal(out.length, 1);
  assert.equal(out[0].id, "id-1");
});

test("normalizeExercises pone 2 series por defecto y tolera listas vacías", () => {
  const out = HST.normalizeExercises(
    [{ name: "Curl", group: "upper", sets: "", rm15: 15, rm10: 20, rm5: 25 }],
    () => "id-2"
  );
  assert.equal(out[0].sets, 2);
  assert.deepEqual(HST.normalizeExercises([], () => "x"), []);
  assert.deepEqual(HST.normalizeExercises(null, () => "x"), []);
});

/* ---------- Semanas y racha ---------- */

test("weekKey devuelve el lunes de la semana", () => {
  // 27 dic 2026 es domingo; su lunes es el 21 dic 2026.
  assert.equal(HST.weekKey(new Date(2026, 11, 27, 12)), "2026-12-21");
  assert.equal(HST.weekKey(new Date(2026, 11, 21, 12)), "2026-12-21");
  assert.equal(HST.weekKey(new Date(2026, 11, 28, 12)), "2026-12-28");
});

test("weekKey cruza bien el cambio de mes y de año", () => {
  // 1 ene 2027 es viernes; su lunes es el 28 dic 2026.
  assert.equal(HST.weekKey(new Date(2027, 0, 1, 12)), "2026-12-28");
});

test("racha: semanas seguidas con sesión cuentan desde la actual", () => {
  const completed = {
    0: { date: new Date(2026, 11, 7, 12).toISOString(), xp: 100 },
    1: { date: new Date(2026, 11, 14, 12).toISOString(), xp: 100 },
    2: { date: new Date(2026, 11, 21, 12).toISOString(), xp: 100 }
  };
  assert.equal(HST.streakWeeksFrom(completed, new Date(2026, 11, 23, 12)), 3);
});

test("racha: si esta semana aún no hay sesión, cuenta desde la pasada", () => {
  const completed = {
    0: { date: new Date(2026, 11, 14, 12).toISOString(), xp: 100 },
    1: { date: new Date(2026, 11, 21, 12).toISOString(), xp: 100 }
  };
  // Lunes 28 dic sin entrenar todavía: la racha sigue viva con 2.
  assert.equal(HST.streakWeeksFrom(completed, new Date(2026, 11, 28, 12)), 2);
});

test("racha: una semana en blanco la rompe", () => {
  const completed = {
    0: { date: new Date(2026, 11, 7, 12).toISOString(), xp: 100 },
    1: { date: new Date(2026, 11, 21, 12).toISOString(), xp: 100 }
  };
  assert.equal(HST.streakWeeksFrom(completed, new Date(2026, 11, 23, 12)), 1);
  assert.equal(HST.streakWeeksFrom({}, new Date(2026, 11, 23, 12)), 0);
  assert.equal(HST.streakWeeksFrom(null, new Date(2026, 11, 23, 12)), 0);
});

/* ---------- Medallas ---------- */

function completedUpTo(n) {
  const out = {};
  for (let i = 0; i < n; i++) out[i] = { date: "2026-12-21T12:00:00.000Z", xp: 100 };
  return out;
}
const got = (medals, name) => medals.find((m) => m.name === name).got;

test("sin sesiones no hay ninguna medalla", () => {
  const medals = HST.medalsFor(full, {}, 0);
  assert.equal(medals.length, 12);
  assert.ok(medals.every((m) => !m.got));
});

test("primera sesión y primer jefe dan sus medallas", () => {
  assert.equal(got(HST.medalsFor(full, completedUpTo(1), 0), "Primera misión"), true);
  assert.equal(got(HST.medalsFor(full, completedUpTo(5), 0), "Cazajefes"), false);
  assert.equal(got(HST.medalsFor(full, completedUpTo(6), 0), "Cazajefes"), true);
});

test("completar un bloque entero da Escalera perfecta", () => {
  assert.equal(got(HST.medalsFor(full, completedUpTo(5), 0), "Escalera perfecta"), false);
  assert.equal(got(HST.medalsFor(full, completedUpTo(6), 0), "Escalera perfecta"), true);
});

test("medallas de racha, ciclo completo y segundo ciclo", () => {
  assert.equal(got(HST.medalsFor(full, completedUpTo(6), 3), "En racha"), true);
  assert.equal(got(HST.medalsFor(full, completedUpTo(6), 2), "En racha"), false);
  assert.equal(got(HST.medalsFor(full, completedUpTo(18), 0), "Ciclo completo"), true);
  assert.equal(got(HST.medalsFor(full, completedUpTo(17), 0), "Ciclo completo"), false);
  assert.equal(got(HST.medalsFor({ ...full, cycle: 2 }, {}, 0), "Renacido"), true);
  assert.equal(got(HST.medalsFor(full, {}, 0), "Renacido"), false);
});

test("el ciclo completo con negativas exige las 24 sesiones", () => {
  assert.equal(got(HST.medalsFor(fullNeg, completedUpTo(18), 0), "Ciclo completo"), false);
  assert.equal(got(HST.medalsFor(fullNeg, completedUpTo(24), 0), "Ciclo completo"), true);
});

test("las doce medallas: nombres y orden aprobados", () => {
  assert.deepEqual(
    HST.medalsFor(full, {}, 0).map((m) => m.name),
    [
      "Primera misión", "Cazajefes", "Escalera perfecta", "En racha",
      "Ciclo completo", "Renacido", "Semana perfecta",
      "Negativas superadas", "Tonelaje", "Archivo vivo", "Nivel 10",
      "Veterano",
    ]
  );
});

test("Semana perfecta: 3 sesiones en la misma semana", () => {
  const semana = {
    0: { date: "2026-12-21T10:00:00.000Z", xp: 100 },
    1: { date: "2026-12-23T10:00:00.000Z", xp: 100 },
    2: { date: "2026-12-25T10:00:00.000Z", xp: 100 },
  };
  assert.equal(got(HST.medalsFor(full, semana, 0), "Semana perfecta"), true);
  const repartidas = {
    0: { date: "2026-12-21T10:00:00.000Z", xp: 100 },
    1: { date: "2026-12-28T10:00:00.000Z", xp: 100 },
    2: { date: "2027-01-04T10:00:00.000Z", xp: 100 },
  };
  assert.equal(got(HST.medalsFor(full, repartidas, 0), "Semana perfecta"), false);
});

test("Negativas superadas exige cerrar el bloque excéntrico", () => {
  assert.equal(got(HST.medalsFor(fullNeg, completedUpTo(23), 0), "Negativas superadas"), false);
  assert.equal(got(HST.medalsFor(fullNeg, completedUpTo(24), 0), "Negativas superadas"), true);
  // Sin negativas en el ciclo no hay bloque que cerrar.
  assert.equal(got(HST.medalsFor(full, completedUpTo(18), 0), "Negativas superadas"), false);
});

test("Tonelaje, Archivo vivo y Nivel 10 miran el contexto", () => {
  assert.equal(got(HST.medalsFor(full, {}, 0, { tonnageKg: 9_999 }), "Tonelaje"), false);
  assert.equal(got(HST.medalsFor(full, {}, 0, { tonnageKg: 10_000 }), "Tonelaje"), true);
  assert.equal(got(HST.medalsFor(full, {}, 0, { photoCount: 5 }), "Archivo vivo"), false);
  assert.equal(got(HST.medalsFor(full, {}, 0, { photoCount: 6 }), "Archivo vivo"), true);
  // XP justo para el nivel 10 según levelOf.
  let xp10 = 0;
  while (HST.levelOf(xp10).level < 10) xp10 += 100;
  assert.equal(got(HST.medalsFor(full, {}, 0, { xp: xp10 - 100 }), "Nivel 10"), false);
  assert.equal(got(HST.medalsFor(full, {}, 0, { xp: xp10 }), "Nivel 10"), true);
});

test("Veterano: 3 ciclos completados", () => {
  assert.equal(got(HST.medalsFor({ ...full, cycle: 3 }, completedUpTo(17), 0), "Veterano"), false);
  assert.equal(got(HST.medalsFor({ ...full, cycle: 3 }, completedUpTo(18), 0), "Veterano"), true);
  assert.equal(got(HST.medalsFor({ ...full, cycle: 4 }, {}, 0), "Veterano"), true);
});

test("tonnageForSession suma series × repeticiones × kilos", () => {
  const session = HST.sessionsOf(full)[0]; // 15 reps al 70%
  // Banca 2×15×28 kg + sentadilla 2×15×42 kg = 840 + 1260.
  assert.equal(HST.tonnageForSession([bench, squat], session), 2100);
});

test("una medalla registrada es permanente y conserva su fecha", () => {
  const earned = { "primera-mision": { earnedAt: "2026-12-21T10:00:00.000Z" } };
  const medals = HST.medalsFor({ ...full, cycle: 2 }, {}, 0, { earned });
  const primera = medals.find((m) => m.id === "primera-mision");
  assert.equal(primera.got, true);
  assert.equal(primera.earnedAt, "2026-12-21T10:00:00.000Z");
});

test("recordMedals sella con fecha y rellena sin inventarla", () => {
  const medals = HST.medalsFor(full, completedUpTo(1), 0);
  const stamped = HST.recordMedals(medals, {}, "2026-12-27T20:48:00.000Z");
  assert.deepEqual(stamped, {
    "primera-mision": { earnedAt: "2026-12-27T20:48:00.000Z" },
  });
  const backfilled = HST.recordMedals(medals, {}, null);
  assert.deepEqual(backfilled, { "primera-mision": { earnedAt: null } });
  // Sin nada nuevo devuelve el mismo registro (sin guardado extra).
  assert.equal(HST.recordMedals(medals, stamped, "2027-01-01T00:00:00.000Z"), stamped);
});

/* ---------- Anillos de Actividad en tiempo real ---------- */

test("activityProgressOf: cada serie marcada mueve los tres anillos sin completar", () => {
  const now = new Date(2026, 11, 27, 12);
  const base = {
    profile: { ...full, name: "Héroe" },
    exercises: [bench, squat],
    xp: 100,
    phase: "training",
    progress: {
      current: 1,
      completed: { 0: { date: new Date(2026, 11, 21, 10).toISOString(), xp: 100 } },
      checks: { 1: { b: [true, false], s: [true, false] } },
    },
  };
  const activity = HST.activityProgressOf(base, now);
  assert.equal(activity.doneSets, 2);
  assert.equal(activity.totalSets, 4);
  assert.equal(activity.currentFraction, 0.5);
  assert.equal(activity.currentIdx, 1);
  // Ciclo: 1 sesión entera + media en curso, sobre 18.
  assert.equal(activity.cycleFraction, 1.5 / 18);
  // Semana: 1 completada esta semana + media en curso, sobre 3.
  assert.equal(activity.weekFraction, 1.5 / 3);
  // Nivel: 100 XP reales + media sesión anticipada (50), sobre 300.
  assert.equal(activity.levelFraction, 150 / 300);
  assert.equal(activity.level.level, 1);
  // Una serie más mueve los tres anillos; desmarcar los devuelve.
  const more = HST.activityProgressOf(
    { ...base, progress: { ...base.progress, checks: { 1: { b: [true, true], s: [true, false] } } } },
    now
  );
  assert.ok(more.cycleFraction > activity.cycleFraction);
  assert.ok(more.weekFraction > activity.weekFraction);
  assert.ok(more.levelFraction > activity.levelFraction);
  const none = HST.activityProgressOf(
    { ...base, progress: { ...base.progress, checks: {} } },
    now
  );
  assert.equal(none.currentFraction, 0);
  assert.equal(none.cycleFraction, 1 / 18);
});

test("activityProgressOf: sin doble conteo ni fracción en regeneración", () => {
  const now = new Date(2026, 11, 27, 12);
  const completed = {
    0: { date: new Date(2026, 11, 21, 10).toISOString(), xp: 100 },
    1: { date: new Date(2026, 11, 23, 10).toISOString(), xp: 100 },
  };
  // La sesión actual ya completada cuenta entera una sola vez,
  // aunque sus checks sigan guardados.
  const done = HST.activityProgressOf(
    {
      profile: { ...full, name: "Héroe" },
      exercises: [bench, squat],
      xp: 200,
      phase: "training",
      progress: { current: 1, completed, checks: { 1: { b: [true, true], s: [true, true] } } },
    },
    now
  );
  assert.equal(done.currentFraction, 0);
  assert.equal(done.currentIdx, null);
  assert.equal(done.cycleFraction, 2 / 18);
  // En regeneración no hay fracción que anticipar.
  const regen = HST.activityProgressOf(
    {
      profile: { ...full, name: "Héroe" },
      exercises: [bench, squat],
      xp: 200,
      phase: "regen",
      progress: { current: 2, completed, checks: { 2: { b: [true, true] } } },
    },
    now
  );
  assert.equal(regen.currentFraction, 0);
  // Checks de más (ejercicio editado) se recortan a las series reales.
  const capped = HST.activityProgressOf(
    {
      profile: { ...full, name: "Héroe" },
      exercises: [bench, squat],
      xp: 0,
      phase: "training",
      progress: {
        current: 0,
        completed: {},
        checks: { 0: { b: [true, true, true], s: [true, true], otro: [true] } },
      },
    },
    now
  );
  assert.equal(capped.doneSets, 4);
  assert.equal(capped.currentFraction, 1);
});

test("activityProgressOf: crear un ejercicio en Boost nunca sube el anillo verde de XP", () => {
  // Stefano: en Boost Performance, al crear un ejercicio le crecía
  // el círculo verde de experiencia. Crear ejercicios no da XP:
  // sin series marcadas la fracción de nivel queda igual y con
  // series marcadas se diluye (más series totales), nunca crece.
  const now = new Date(2026, 11, 30, 12);
  const curl = { id: "c", name: "Curl de bíceps", group: "upper", sets: 2, rm15: 15, rm10: 18.75, rm5: 22.5 };
  const base = {
    profile: { ...full, name: "Héroe", boostPercent: 10 },
    exercises: [bench, squat],
    xp: 100,
    phase: "training",
    progress: { current: 0, completed: {}, checks: {} },
  };
  const before = HST.activityProgressOf(base, now);
  const after = HST.activityProgressOf({ ...base, exercises: [bench, squat, curl] }, now);
  assert.equal(after.levelFraction, before.levelFraction);
  assert.equal(after.levelFraction, 100 / 300);
  // Con media sesión marcada, añadir el ejercicio diluye la
  // fracción anticipada: de 2/4 a 2/6 series, el anillo baja.
  const marked = {
    ...base,
    progress: { current: 0, completed: {}, checks: { 0: { b: [true, false], s: [true, false] } } },
  };
  const markedBefore = HST.activityProgressOf(marked, now);
  const markedAfter = HST.activityProgressOf({ ...marked, exercises: [bench, squat, curl] }, now);
  assert.equal(markedBefore.levelFraction, 150 / 300);
  assert.ok(markedAfter.levelFraction < markedBefore.levelFraction);
});

/* ---------- Descansos y fin de semana en el Mapa ---------- */

test("mapPathOf: sesión, descanso, sesión, descanso, sesión, fin de semana por semana", () => {
  const kinds = HST.mapPathOf(full, "2026-12-28")
    .filter((item) => (item.kind === "session" ? item.session.block : item.block) === 0)
    .map((item) => (item.kind === "session" ? `S${item.session.step + 1}` : item.kind));
  assert.deepEqual(kinds, [
    "S1", "rest", "S2", "rest", "S3", "weekend",
    "S4", "rest", "S5", "rest", "S6", "weekend",
  ]);
});

test("mapPathOf: variante corta y negativas repiten el patrón sin sesiones extra", () => {
  for (const [profile, sessions] of [[short, 12], [fullNeg, 24], [shortNeg, 18]] as const) {
    const path = HST.mapPathOf(profile, "2026-12-28");
    assert.equal(path.filter((i) => i.kind === "session").length, sessions);
    assert.equal(HST.sessionsOf(profile).length, sessions);
    // 4 descansos por bloque; fin de semana tras la sesión 3 y
    // tras el jefe solo si viene otro bloque.
    const blocks = sessions / 6;
    assert.equal(path.filter((i) => i.kind === "rest").length, blocks * 4);
    assert.equal(path.filter((i) => i.kind === "weekend").length, blocks * 2 - 1);
    assert.equal(path[path.length - 1].kind, "session");
    const last = path[path.length - 1];
    assert.ok(last.kind === "session" && last.session.isBoss);
  }
});

test("mapPathOf: los descansos no dan XP ni cuentan en anillos o progreso", () => {
  const path = HST.mapPathOf(full, "2026-12-28");
  const xp = path.reduce(
    (acc, item) => acc + (item.kind === "session" ? HST.xpForSession(item.session) : 0),
    0
  );
  assert.equal(xp, HST.sessionsOf(full).reduce((acc, s) => acc + HST.xpForSession(s), 0));
  const activity = HST.activityProgressOf(
    {
      profile: { ...full, name: "Héroe" },
      exercises: [bench],
      xp: 0,
      phase: "training",
      progress: { current: 0, completed: {}, checks: {} },
    },
    new Date(2026, 11, 30, 12)
  );
  assert.equal(activity.totalSessions, 18);
  assert.equal(activity.cycleFraction, 0);
});

test("mapPathOf: inicio miércoles y viernes, ejemplos de Stefano", () => {
  const label = (start: string) =>
    HST.mapPathOf(full, start)
      .filter((item) => (item.kind === "session" ? item.session.block : item.block) === 0)
      .map((item) => `${item.kind === "session" ? `S${item.session.step + 1}` : item.kind}@${item.date}`);
  // Miércoles 30 dic 2026 como día 1.
  assert.deepEqual(label("2026-12-30"), [
    "S1@2026-12-30", "rest@2026-12-31", "S2@2027-01-01", "weekend@2027-01-02",
    "S3@2027-01-04", "rest@2027-01-05", "S4@2027-01-06", "rest@2027-01-07",
    "S5@2027-01-08", "weekend@2027-01-09", "S6@2027-01-11", "rest@2027-01-12",
  ]);
  // Viernes 1 ene 2027 como día 1.
  assert.deepEqual(label("2027-01-01"), [
    "S1@2027-01-01", "weekend@2027-01-02", "S2@2027-01-04", "rest@2027-01-05",
    "S3@2027-01-06", "rest@2027-01-07", "S4@2027-01-08", "weekend@2027-01-09",
    "S5@2027-01-11", "rest@2027-01-12", "S6@2027-01-13", "rest@2027-01-14",
  ]);
});

test("mapPathOf: cualquier día de inicio cae en lun/mié/vie y el fin de semana es sáb/dom", () => {
  // Lunes 28 dic 2026 a domingo 3 ene 2027.
  const starts = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];
  const firstSession = ["2026-12-28", "2026-12-30", "2026-12-30", "2027-01-01", "2027-01-01", "2027-01-04", "2027-01-04"];
  starts.forEach((start, i) => {
    const path = HST.mapPathOf(full, start);
    const sessions = path.filter((item) => item.kind === "session");
    assert.equal(sessions.length, 18);
    assert.equal(sessions[0].kind === "session" && sessions[0].date, firstSession[i]);
    for (const item of path) {
      const day = HST.parseLocalDateKey(item.date)!;
      if (item.kind === "session") assert.ok([1, 3, 5].includes(day.getDay()), item.date);
      if (item.kind === "rest") assert.ok([2, 4].includes(day.getDay()), item.date);
      if (item.kind === "weekend") assert.ok([0, 6].includes(day.getDay()), item.date);
    }
    // Sin huecos ni solapes de calendario hasta la última sesión.
    const dates = path.map((item) => item.date);
    assert.deepEqual(dates, [...dates].sort());
    assert.equal(new Set(dates).size, dates.length);
  });
  // Empezar en día libre lo muestra primero, sin esperar una semana.
  assert.equal(HST.mapPathOf(full, "2026-12-29")[0].kind, "rest");
  assert.equal(HST.mapPathOf(full, "2027-01-02")[0].kind, "weekend");
  assert.equal(HST.mapPathOf(full, "2027-01-03")[0].kind, "weekend");
});

test("cycleStartDateOf: persistida manda y la existente se deriva sin reescribir", () => {
  const base = {
    profile: { ...full, name: "Héroe", cycleStartDate: "2026-12-30" },
    progress: { completed: {} },
    createdAt: "2026-12-01T10:00:00.000Z",
  };
  assert.equal(HST.cycleStartDateOf(base), "2026-12-30");
  // Sin campo y sin sesiones: fecha de creación.
  assert.equal(
    HST.cycleStartDateOf({ ...base, profile: { ...full, name: "Héroe" } }),
    HST.localDateKey(new Date(base.createdAt))
  );
  // Con la sesión 3 completada un lunes, el inicio derivado es
  // el miércoles anterior (S1 mié, S2 vie, S3 lun).
  assert.equal(
    HST.cycleStartDateOf({
      profile: { ...full, name: "Héroe" },
      progress: { completed: { 2: { date: new Date(2027, 0, 4, 18).toISOString(), xp: 100 } } },
      createdAt: base.createdAt,
    }),
    "2026-12-30"
  );
});

/* ---------- Bloqueo hasta el día planeado y recálculo ---------- */

const schedState = (patch: Record<string, unknown> = {}) => ({
  profile: { ...full, name: "Héroe", cycleStartDate: "2026-12-28" },
  progress: { current: 0, completed: {} },
  createdAt: "2026-12-27T10:00:00.000Z",
  phase: "training",
  ...patch,
});

test("nextPlannedSessionDate: siguiente lun/mié/vie con al menos un descanso", () => {
  // Semana del lunes 28 dic 2026 al domingo 3 ene 2027.
  const cases: [string, string][] = [
    ["2026-12-28", "2026-12-30"], // lunes -> miércoles
    ["2026-12-29", "2027-01-01"], // martes (tarde) -> viernes
    ["2026-12-30", "2027-01-01"], // miércoles -> viernes
    ["2026-12-31", "2027-01-04"], // jueves -> lunes
    ["2027-01-01", "2027-01-04"], // viernes -> lunes
    ["2027-01-02", "2027-01-04"], // sábado -> lunes
    ["2027-01-03", "2027-01-06"], // domingo -> miércoles
  ];
  for (const [done, next] of cases) {
    assert.equal(HST.nextPlannedSessionDate(done), next, done);
    const gap =
      (HST.parseLocalDateKey(next)!.getTime() - HST.parseLocalDateKey(done)!.getTime()) / 864e5;
    assert.ok(gap >= 2, `${done} -> ${next} deja descanso`);
  }
});

test("sessionScheduleOf: bloqueada antes, disponible el día planeado y atrasada después", () => {
  const state = schedState();
  const before = HST.sessionScheduleOf(state, new Date(2026, 11, 27, 23, 59));
  assert.deepEqual(
    { planned: before?.plannedDate, locked: before?.locked, overdue: before?.overdue },
    { planned: "2026-12-28", locked: true, overdue: false }
  );
  const onDay = HST.sessionScheduleOf(state, new Date(2026, 11, 28, 0, 1));
  assert.equal(onDay?.locked, false);
  assert.equal(onDay?.overdue, false);
  const late = HST.sessionScheduleOf(state, new Date(2027, 0, 5, 12));
  assert.equal(late?.locked, false);
  assert.equal(late?.overdue, true);
  // Primera sesión si el ciclo empieza en descanso/fin de semana.
  for (const [start, planned] of [["2026-12-29", "2026-12-30"], ["2027-01-02", "2027-01-04"], ["2027-01-03", "2027-01-04"]] as const) {
    const s = HST.sessionScheduleOf(
      schedState({ profile: { ...full, name: "Héroe", cycleStartDate: start } }),
      new Date(2026, 11, 28, 12)
    );
    assert.equal(s?.plannedDate, planned);
    assert.equal(s?.locked, true);
  }
  // Regeneración: sin bloqueo de misión.
  assert.equal(HST.sessionScheduleOf(schedState({ phase: "regen" }), new Date()), null);
});

test("plannedSessionDatesOf: terminar tarde recalcula el futuro y conserva el historial", () => {
  // S1 planeada lunes 28, terminada martes 29: S2 viernes 1,
  // S3 lunes 4... La fecha real de S1 no se reescribe.
  const state = schedState({
    progress: {
      current: 1,
      completed: { 0: { date: new Date(2026, 11, 29, 19).toISOString(), xp: 100 } },
    },
  });
  const dates = HST.plannedSessionDatesOf(state);
  assert.deepEqual(dates.slice(0, 7), [
    "2026-12-29", "2027-01-01", "2027-01-04", "2027-01-06",
    "2027-01-08", "2027-01-11", "2027-01-13",
  ]);
  const schedule = HST.sessionScheduleOf(state, new Date(2026, 11, 30, 12));
  assert.equal(schedule?.plannedDate, "2027-01-01");
  assert.equal(schedule?.locked, true);
  // El Mapa mueve descansos con el nuevo plan: mié y jue libres.
  const path = HST.mapPathOf(full, "2026-12-28", state.progress.completed);
  const labels = path.slice(0, 6).map((i) => `${i.kind}@${i.date}`);
  assert.deepEqual(labels, [
    "session@2026-12-29", "rest@2026-12-30", "rest@2026-12-31",
    "session@2027-01-01", "weekend@2027-01-02", "session@2027-01-04",
  ]);
});

test("plannedSessionDatesOf: cuentas existentes sin fechas válidas no se rompen", () => {
  const state = {
    profile: { ...full, name: "Héroe" },
    progress: {
      current: 1,
      completed: { 0: { date: "no-es-fecha", xp: 100 } },
    },
    createdAt: "2026-12-28T10:00:00.000Z",
    phase: "training",
  };
  const dates = HST.plannedSessionDatesOf(state);
  assert.equal(dates[0], HST.firstPlannedSessionDate(HST.cycleStartDateOf(state)));
  assert.equal(dates[1], HST.nextPlannedSessionDate(dates[0]));
  assert.equal(state.progress.completed[0].date, "no-es-fecha");
});
