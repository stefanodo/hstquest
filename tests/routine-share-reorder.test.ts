/*
 * v1.9.0: reordenar ejercicios en la sesión y compartir rutina.
 *
 * Decisión de orden (Stefano, 29 dic 2026): no es fijo. Se puede
 * cambiar en el momento del entrenamiento (máquina ocupada:
 * saltas a otro ejercicio) y al día siguiente. El orden que
 * dejas persiste como nuevo orden base. Implementación: id
 * estable por ejercicio (las series marcadas van por id) más
 * campo `order` entero reindexado 0..n-1 en el mismo documento
 * de estado por cuenta; reordenar es una sola escritura del
 * estado, sin romper progreso ni kilos.
 */
import { afterAll as after, beforeAll as before, describe, expect, test } from "vitest";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { createApp } from "../server/app.ts";
import { MemoryRepository, BlobRepository, type BlobClient } from "../server/repository.ts";
import {
  buildRoutineShare,
  importRoutineState,
  publicRoutineShare,
  routineShareExpired,
} from "../server/routine-share.ts";
import {
  kgFor,
  moveExercise,
  orderedExercises,
  reorderExercisesByIds,
  sessionsOf,
  type Exercise,
} from "../src/lib/hst.ts";
import { QuestStore, normalizeQuestState } from "../src/stores/QuestStore.ts";
import type { QuestState } from "../src/lib/types.ts";
import { sessionCookieFor } from "./session-cookie.ts";

const exercises: Exercise[] = [
  { id: "squat", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90, order: 0 },
  { id: "bench", name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5, order: 1 },
  { id: "row", name: "Remo con barra", group: "upper", sets: 2, rm15: 35, rm10: 45, rm5: 55, order: 2 },
];

const state = (over: Partial<QuestState> = {}): QuestState => ({
  profile: { name: "Héroe", variant: "full", negatives: false, decond: 12, cycle: 1 },
  exercises: exercises.map((e) => ({ ...e })),
  progress: { current: 0, completed: {}, checks: {} },
  xp: 0,
  weightLogs: [],
  phase: "training",
  regenStart: null,
  theme: "auto",
  createdAt: "2026-12-29T10:00:00.000Z",
  medals: {},
  stats: { tonnageKg: 0 },
  ...over,
});

describe("orden de ejercicios: id estable + order reindexado", () => {
  test("migración: estados sin order mandan por posición en el array", () => {
    const legacy = exercises.map(({ order: _order, ...e }) => e);
    expect(orderedExercises(legacy).map((e) => e.id)).toEqual(["squat", "bench", "row"]);
    const normalized = normalizeQuestState(state({ exercises: legacy as Exercise[] }));
    expect(normalized.exercises.map((e) => [e.id, e.order])).toEqual([
      ["squat", 0],
      ["bench", 1],
      ["row", 2],
    ]);
  });

  test("máquina ocupada: reordenar en plena sesión no pierde series ni kilos", () => {
    const session = sessionsOf({ variant: "full", negatives: false })[0];
    const kgBefore = Object.fromEntries(exercises.map((e) => [e.id, kgFor(e, session)]));
    // Sentadilla hecha, banca ocupada: se salta al remo y la banca va última.
    const next = reorderExercisesByIds(exercises, ["squat", "row", "bench"]);
    expect(next.map((e) => [e.id, e.order])).toEqual([
      ["squat", 0],
      ["row", 1],
      ["bench", 2],
    ]);
    for (const e of next) expect(kgFor(e, session)).toBe(kgBefore[e.id]);
  });

  test("moveExercise sube/baja y en los bordes no rompe nada", () => {
    expect(moveExercise(exercises, "bench", -1).map((e) => e.id)).toEqual([
      "bench",
      "squat",
      "row",
    ]);
    expect(moveExercise(exercises, "squat", -1).map((e) => e.id)).toEqual([
      "squat",
      "bench",
      "row",
    ]);
    expect(moveExercise(exercises, "no-existe", 1).map((e) => e.id)).toEqual([
      "squat",
      "bench",
      "row",
    ]);
  });

  test("QuestStore: el orden persiste para el día siguiente y las series quedan por id", () => {
    const store = new QuestStore();
    store.state = state({
      progress: { current: 0, completed: {}, checks: { "0": { squat: [true, true] } } },
    });
    store.reorderExercises(["row", "squat", "bench"]);
    expect(orderedExercises(store.state!.exercises).map((e) => e.id)).toEqual([
      "row",
      "squat",
      "bench",
    ]);
    expect(store.state!.progress.checks["0"].squat).toEqual([true, true]);
    // Día siguiente: otra sesión, mismo orden base guardado.
    const tomorrow = normalizeQuestState({
      ...store.state!,
      progress: { current: 1, completed: { "0": { date: "2026-12-29T18:00:00.000Z", xp: 100 } }, checks: {} },
    });
    expect(orderedExercises(tomorrow.exercises).map((e) => e.id)).toEqual([
      "row",
      "squat",
      "bench",
    ]);
    // Y se puede volver a cambiar en el momento.
    store.reorderExercises(["squat", "bench", "row"]);
    expect(orderedExercises(store.state!.exercises)[0].id).toBe("squat");
  });
});

describe("compartir rutina: estructura sin pesos", () => {
  test("el enlace lleva grupos, orden y series, nunca los máximos", () => {
    const share = buildRoutineShare(
      "google:owner",
      "Stefano",
      state({ exercises: reorderExercisesByIds(exercises, ["row", "squat", "bench"]) }),
      new Date("2026-12-29T21:45:00.000Z"),
      "codigo-de-prueba"
    );
    expect(share.exercises.map((e) => e.name)).toEqual([
      "Remo con barra",
      "Sentadilla",
      "Press banca",
    ]);
    expect(JSON.stringify(publicRoutineShare(share))).not.toContain("rm15");
    expect(JSON.stringify(publicRoutineShare(share))).not.toContain("google:owner");
    expect(routineShareExpired(share, new Date("2026-12-30T00:00:00.000Z"))).toBe(false);
    expect(routineShareExpired(share, new Date("2027-02-01T00:00:00.000Z"))).toBe(true);
  });

  test("importar sin quest: aventura nueva con los pesos de quien recibe e ids nuevos", () => {
    const share = publicRoutineShare(
      buildRoutineShare("google:owner", "Stefano", state(), new Date(), "codigo-de-prueba")
    );
    let n = 0;
    const imported = importRoutineState(
      null,
      share,
      {
        heroName: "Ana",
        weights: [
          { rm15: 30, rm10: 40, rm5: 50 },
          { rm15: 20, rm10: 25, rm5: 30 },
          { rm15: 15, rm10: 20, rm5: 25 },
        ],
      },
      "Ana Maria",
      new Date("2026-12-29T22:00:00.000Z"),
      () => `nuevo-${++n}`
    );
    expect(imported.profile.name).toBe("Ana");
    expect(imported.exercises.map((e) => [e.id, e.order, e.rm5])).toEqual([
      ["nuevo-1", 0, 50],
      ["nuevo-2", 1, 30],
      ["nuevo-3", 2, 25],
    ]);
    expect(imported.progress).toEqual({ current: 0, completed: {}, checks: {} });
  });

  test("importar con quest: conserva XP/medallas/peso y reinicia el ciclo", () => {
    const share = publicRoutineShare(
      buildRoutineShare("google:owner", "Stefano", state(), new Date(), "codigo-de-prueba")
    );
    const existing = state({
      xp: 500,
      weightLogs: [{ date: "2026-12-29T08:00:00.000Z", kg: 70 }],
      progress: {
        current: 3,
        completed: { "0": { date: "2026-12-28T18:00:00.000Z", xp: 100 } },
        checks: { "3": { squat: [true, false] } },
      },
    });
    const imported = importRoutineState(
      existing,
      share,
      { weights: share.exercises.map(() => ({ rm15: 10, rm10: 12, rm5: 15 })) },
      "Ana Maria"
    );
    expect(imported.xp).toBe(500);
    expect(imported.weightLogs).toHaveLength(1);
    expect(imported.progress.current).toBe(0);
    expect(imported.progress.checks).toEqual({});
  });
});

describe("API de rutina compartida", () => {
  let server: Server;
  let base: string;
  const repo = new MemoryRepository();

  before(async () => {
    server = createApp(repo).listen(0);
    await new Promise<void>((r) => server.once("listening", r));
    const addr = server.address();
    base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  });
  after(() => server.close());

  const put = (cookie: string, body: unknown) =>
    fetch(`${base}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });

  test("Stefano comparte y Ana Maria carga la rutina con sus pesos", async () => {
    const stefano = sessionCookieFor("Stefano Comparte");
    const ana = sessionCookieFor("Ana Recibe");
    expect((await put(stefano, state())).status).toBe(200);

    const created = await fetch(`${base}/api/routine-shares`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: stefano },
      body: "{}",
    });
    expect(created.status).toBe(200);
    const { share } = await created.json();
    expect(share.sharedBy).toBe("Stefano Comparte");
    expect(JSON.stringify(share)).not.toContain("rm15");

    // Pública para verla antes de entrar.
    const seen = await fetch(`${base}/api/routine-shares/${share.code}`);
    expect(seen.status).toBe(200);
    expect((await seen.json()).share.exercises).toHaveLength(3);

    // Sin sesión no se importa.
    const anon = await fetch(`${base}/api/routine-shares/${share.code}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weights: [] }),
    });
    expect(anon.status).toBe(401);

    const imported = await fetch(`${base}/api/routine-shares/${share.code}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: ana },
      body: JSON.stringify({
        heroName: "Ana",
        weights: [
          { rm15: 30, rm10: 40, rm5: 50 },
          { rm15: 20, rm10: 25, rm5: 30 },
          { rm15: 15, rm10: 20, rm5: 25 },
        ],
      }),
    });
    expect(imported.status).toBe(200);
    const { state: anaState } = await imported.json();
    expect(anaState.profile.name).toBe("Ana");
    expect(anaState.exercises.map((e: Exercise) => e.name)).toEqual([
      "Sentadilla",
      "Press banca",
      "Remo con barra",
    ]);
    expect(anaState.exercises[0].rm5).toBe(50);
    expect(anaState.exercises[0].id).not.toBe("squat");

    // Revocar: solo el dueño, y el enlace muere.
    const revokeByAna = await fetch(`${base}/api/routine-shares/${share.code}`, {
      method: "DELETE",
      headers: { cookie: ana },
    });
    expect(revokeByAna.status).toBe(404);
    const revoked = await fetch(`${base}/api/routine-shares/${share.code}`, {
      method: "DELETE",
      headers: { cookie: stefano },
    });
    expect(revoked.status).toBe(200);
    expect((await fetch(`${base}/api/routine-shares/${share.code}`)).status).toBe(404);
  });

  test("sin rutina no se comparte; código inventado y caducado responden claro", async () => {
    const cookie = sessionCookieFor("Sin Rutina");
    const created = await fetch(`${base}/api/routine-shares`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: "{}",
    });
    expect(created.status).toBe(409);
    expect((await fetch(`${base}/api/routine-shares/no-existe-123`)).status).toBe(404);

    await repo.saveRoutineShare({
      ...buildRoutineShare("google:x", "X", state(), new Date("2026-01-01T00:00:00.000Z"), "caducado-123"),
    });
    const expired = await fetch(`${base}/api/routine-shares/caducado-123`);
    expect(expired.status).toBe(410);
  });

  test("borrar la cuenta borra también sus enlaces", async () => {
    const cookie = sessionCookieFor("Borra Enlaces");
    await put(cookie, state());
    const created = await fetch(`${base}/api/routine-shares`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: "{}",
    });
    const { share } = await created.json();
    const deleted = await fetch(`${base}/api/account`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(deleted.status).toBe(200);
    expect((await fetch(`${base}/api/routine-shares/${share.code}`)).status).toBe(404);
  });
});

describe("repositorio Blob de enlaces", () => {
  test("guarda, lee, revoca solo el dueño y borra con la cuenta", async () => {
    const store = new Map<string, string>();
    const client: BlobClient = {
      get: async (p) => store.get(p) ?? null,
      put: async (p, body) => void store.set(p, body),
      del: async (p) => void store.delete(p),
      getBytes: async () => null,
      putBytes: async () => undefined,
    };
    const repo = new BlobRepository(client);
    const share = buildRoutineShare("google:owner", "Stefano", state(), new Date(), "blob-code-123");
    await repo.saveRoutineShare(share);
    assert.equal((await repo.getRoutineShare("blob-code-123"))?.sharedBy, "Stefano");
    assert.equal(await repo.deleteRoutineShare("blob-code-123", "google:otra"), false);
    await repo.deleteRoutineSharesOf("google:owner");
    assert.equal(await repo.getRoutineShare("blob-code-123"), null);
  });
});
