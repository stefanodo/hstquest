// @vitest-environment jsdom
import { autorun } from "mobx";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { normalizeChecks } from "../src/lib/hst.js";
import type { QuestState } from "../src/lib/types.js";
import { AuthStore } from "../src/stores/AuthStore.js";
import { QuestStore } from "../src/stores/QuestStore.js";
import { RootStore } from "../src/stores/RootStore.js";
import { ToastStore } from "../src/stores/ToastStore.js";
import { UiStore } from "../src/stores/UiStore.js";

/*
 * Tests de las stores MobX (regla del proyecto: todo cambio crea sus
 * tests). La API se simula con fetch falso; localStorage es el de jsdom.
 */

const user = { id: "demo:stefano", name: "Stefano", provider: "demo" as const };

function questState(patch: Partial<QuestState> = {}): QuestState {
  return {
    profile: { name: "Stefano", variant: "full", negatives: true, decond: 12, cycle: 1 },
    exercises: [
      { id: "sq", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 },
      { id: "bp", name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5 },
    ],
    progress: { current: 0, completed: {}, checks: {} },
    xp: 0,
    weightLogs: [],
    phase: "training",
    regenStart: null,
    theme: "auto",
    createdAt: "2026-12-27T00:00:00.000Z",
    medals: {},
    stats: { tonnageKg: 0 },
    ...patch,
  };
}

function mockFetch(handler: (url: string, init?: RequestInit) => { status: number; body: unknown }) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const { status, body } = handler(url, init);
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("ToastStore", () => {
  test("push añade, limita a 4 y dismiss/clear vacían", () => {
    const toast = new ToastStore();
    expect(toast.items).toEqual([]);
    const id = toast.push("ok", "Guardado");
    toast.push("info", "a");
    toast.push("info", "b");
    toast.push("err", "c");
    toast.push("info", "d");
    expect(toast.items).toHaveLength(4);
    expect(toast.items[0].message).toBe("a");
    toast.dismiss(toast.items[0].id);
    expect(toast.items).toHaveLength(3);
    toast.clear();
    expect(toast.items).toEqual([]);
    expect(id).toBeGreaterThan(0);
  });

  test("autorun reacciona a los push", () => {
    const toast = new ToastStore();
    const seen: number[] = [];
    const dispose = autorun(() => seen.push(toast.items.length));
    toast.push("ok", "uno");
    toast.push("ok", "dos");
    dispose();
    toast.push("ok", "tres");
    expect(seen).toEqual([0, 1, 2]);
  });
});

describe("UiStore", () => {
  test("estado inicial por defecto y acciones de pestaña/gráfico/hoja/celebración", () => {
    const ui = new UiStore();
    expect(ui.tab).toBe("mapa");
    expect(ui.theme).toBe("auto");
    expect(ui.chart).toBe("semana");
    ui.setTab("mision");
    ui.setChart("peso");
    ui.openSheet(5);
    expect(ui.sheetSessionIdx).toBe(5);
    ui.closeSheet();
    expect(ui.sheetSessionIdx).toBeNull();
    ui.showCelebrate({ xp: 250, title: "Jefe derrotado", msg: "Bien" });
    expect(ui.celebrate?.xp).toBe(250);
    ui.hideCelebrate();
    expect(ui.celebrate).toBeNull();
    ui.dispose();
  });

  test("las reacciones persisten preferencias en localStorage y aplican el tema", () => {
    const ui = new UiStore();
    ui.setTheme("dark");
    ui.setTab("heroe");
    ui.setChart("ciclo");
    expect(JSON.parse(window.localStorage.getItem("hst-quest:theme")!)).toBe("dark");
    expect(JSON.parse(window.localStorage.getItem("hst-quest:tab")!)).toBe("heroe");
    expect(JSON.parse(window.localStorage.getItem("hst-quest:chart")!)).toBe("ciclo");
    expect(document.documentElement.dataset.theme).toBe("dark");
    ui.setTheme("auto");
    expect(document.documentElement.dataset.theme).toBeUndefined();
    ui.dispose();

    /* Una store nueva lee las preferencias guardadas. */
    const restored = new UiStore();
    expect(restored.tab).toBe("heroe");
    expect(restored.chart).toBe("ciclo");
    restored.dispose();
  });

  test("sincroniza preferencias entre pestañas con el evento storage", () => {
    const ui = new UiStore();
    window.localStorage.setItem("hst-quest:theme", JSON.stringify("light"));
    window.dispatchEvent(new StorageEvent("storage", { key: "hst-quest:theme", newValue: '"light"' }));
    expect(ui.theme).toBe("light");
    window.localStorage.setItem("hst-quest:tab", JSON.stringify("ajustes"));
    window.dispatchEvent(new StorageEvent("storage", { key: "hst-quest:tab", newValue: '"ajustes"' }));
    expect(ui.tab).toBe("ajustes");
    ui.dispose();
  });

  test("preferencia corrupta en localStorage vuelve al valor por defecto", () => {
    window.localStorage.setItem("hst-quest:theme", "{no-json");
    window.localStorage.setItem("hst-quest:tab", JSON.stringify("inventada"));
    const ui = new UiStore();
    expect(ui.theme).toBe("auto");
    expect(ui.tab).toBe("mapa");
    ui.dispose();
  });
});

describe("AuthStore", () => {
  test("bootstrap con sesión: config, usuario y computed", async () => {
    mockFetch((url) =>
      url.endsWith("/api/auth/config")
        ? { status: 200, body: { googleClientId: null, googleIosClientId: null, emailConfirmation: false } }
        : { status: 200, body: { user } }
    );
    const auth = new AuthStore();
    expect(auth.loading).toBe(true);
    await auth.bootstrap();
    expect(auth.loading).toBe(false);
    expect(auth.isAuthenticated).toBe(true);
    expect(auth.googleEnabled).toBe(false);
    expect(auth.user?.name).toBe("Stefano");
  });

  test("bootstrap sin sesión (401) deja user a null sin lanzar", async () => {
    mockFetch((url) =>
      url.endsWith("/api/auth/config")
        ? { status: 200, body: { googleClientId: "client-id", googleIosClientId: null, emailConfirmation: false } }
        : { status: 401, body: { error: { code: "UNAUTHORIZED", message: "Sin sesión" } } }
    );
    const auth = new AuthStore();
    await auth.bootstrap();
    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
    expect(auth.googleEnabled).toBe(true);
  });

  test("loginGoogle, logout y expireSession", async () => {
    mockFetch(() => ({ status: 200, body: { user, ok: true } }));
    const auth = new AuthStore();
    await auth.loginGoogle("credencial");
    expect(auth.isAuthenticated).toBe(true);
    auth.expireSession();
    expect(auth.user).toBeNull();
    auth.setUser(user);
    expect(auth.isAuthenticated).toBe(true);
  });
});

describe("QuestStore", () => {
  test("computed sin quest: todo a cero y sin misión", () => {
    const quest = new QuestStore();
    expect(quest.hasQuest).toBe(false);
    expect(quest.sessions).toEqual([]);
    expect(quest.blocks).toEqual([]);
    expect(quest.level.level).toBe(1);
    expect(quest.streak).toBe(0);
    expect(quest.completedCount).toBe(0);
    expect(quest.medals).toEqual([]);
    expect(quest.currentSession).toBeNull();
    expect(quest.cycleProgressPct).toBe(0);
  });

  test("load trae el estado y los computed derivan sesiones/nivel/medallas", async () => {
    mockFetch(() => ({ status: 200, body: { state: questState({ xp: 350 }) } }));
    const quest = new QuestStore();
    await quest.load();
    expect(quest.hasQuest).toBe(true);
    expect(quest.sessions).toHaveLength(24); // completo + negativas
    expect(quest.blocks).toHaveLength(4);
    expect(quest.level.level).toBe(2);
    expect(quest.currentSession?.idx).toBe(0);
    expect(quest.medals).toHaveLength(12);
  });

  test("load de un estado antiguo registra las medallas ya ganadas sin fecha", async () => {
    const legacy = questState({
      progress: {
        current: 1,
        completed: { 0: { date: "2026-12-21T10:00:00.000Z", xp: 100 } },
        checks: {},
      },
    }) as Partial<QuestState>;
    delete legacy.medals;
    delete legacy.stats;
    mockFetch(() => ({ status: 200, body: { state: legacy } }));
    const quest = new QuestStore();
    await quest.load();
    // Sin inventar fecha: ganada antes del registro.
    expect(quest.state?.medals).toEqual({ "primera-mision": { earnedAt: null } });
    expect(quest.state?.stats).toEqual({ tonnageKg: 0 });
    const primera = quest.medals.find((m) => m.id === "primera-mision");
    expect(primera?.got).toBe(true);
    expect(primera?.earnedAt).toBeNull();
  });

  test("completar sella la medalla con fecha y suma el tonelaje", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState();
    quest.completeCurrentSession(new Date(2026, 11, 28, 10));
    const earnedAt = quest.state?.medals["primera-mision"]?.earnedAt;
    expect(earnedAt).toBeTruthy();
    expect(new Date(earnedAt as string).getTime()).not.toBeNaN();
    // Sentadilla 2×15×42 + banca 2×15×28 = 2100 kg en la sesión 1.
    expect(quest.state?.stats.tonnageKg).toBe(2100);
    quest.clear();
  });

  test("syncMedals sella Archivo vivo al llegar la sexta foto", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    let photos = 5;
    const quest = new QuestStore({ photoCount: () => photos });
    quest.state = questState();
    quest.syncMedals("2026-12-27T20:48:00.000Z");
    expect(quest.state?.medals["archivo-vivo"]).toBeUndefined();
    photos = 6;
    quest.syncMedals("2026-12-27T20:48:00.000Z");
    expect(quest.state?.medals["archivo-vivo"]).toEqual({
      earnedAt: "2026-12-27T20:48:00.000Z",
    });
    quest.clear();
  });

  test("toggleSet marca y desmarca series de la misión actual", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState();
    quest.toggleSet("sq", 0);
    expect(quest.state.progress.checks[0].sq[0]).toBe(true);
    quest.toggleSet("sq", 0);
    expect(quest.state.progress.checks[0].sq[0]).toBe(false);
    quest.clear();
  });

  test("resetExercise vuelve ese ejercicio al estado 0 sin tocar otros ni kilos/orden", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState();
    quest.toggleSet("sq", 0);
    quest.toggleSet("sq", 1);
    const otherId = quest.state.exercises.find((e) => e.id !== "sq")!.id;
    quest.toggleSet(otherId, 0);
    const before = JSON.parse(JSON.stringify(quest.state.exercises));
    quest.resetExercise("sq");
    expect(quest.state.progress.checks[0].sq).toEqual([false, false]);
    expect(quest.state.progress.checks[0][otherId][0]).toBe(true);
    expect(JSON.parse(JSON.stringify(quest.state.exercises))).toEqual(before);
    quest.clear();
  });

  test("toggleSet en la serie 3 sin marcar las anteriores no deja huecos (null al serializar)", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState({
      exercises: [
        { id: "sq", name: "Sentadilla", group: "lower", sets: 3, rm15: 60, rm10: 75, rm5: 90 },
        { id: "bp", name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5 },
      ],
    });
    // Secuencial: marcar primero la serie 3 ya no crea el array
    // disperso [hueco, hueco, true] que JSON convertía en nulls;
    // la store lo bloquea y no queda ningún hueco.
    quest.toggleSet("sq", 2);
    expect(quest.state.progress.checks[0]?.sq ?? []).toEqual([]);
    expect(JSON.parse(JSON.stringify(quest.state.progress.checks))).toEqual({});
    quest.clear();
  });

  test("deshacer secuencial inverso: con 3 Hecha solo se deshace la 3, luego la 2, luego la 1", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState({
      exercises: [
        { id: "sq", name: "Sentadilla", group: "lower", sets: 3, rm15: 60, rm10: 75, rm5: 90 },
        { id: "bp", name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5 },
      ],
    });
    quest.toggleSet("sq", 0);
    quest.toggleSet("sq", 1);
    quest.toggleSet("sq", 2);
    expect(quest.state.progress.checks[0].sq).toEqual([true, true, true]);
    // Intentar deshacer la 1 o la 2 con posteriores marcadas: bloqueado.
    quest.toggleSet("sq", 0);
    quest.toggleSet("sq", 1);
    expect(quest.state.progress.checks[0].sq).toEqual([true, true, true]);
    // Journey 3→2→1.
    quest.toggleSet("sq", 2);
    expect(quest.state.progress.checks[0].sq).toEqual([true, true, false]);
    quest.toggleSet("sq", 0);
    expect(quest.state.progress.checks[0].sq).toEqual([true, true, false]);
    quest.toggleSet("sq", 1);
    expect(quest.state.progress.checks[0].sq).toEqual([true, false, false]);
    quest.toggleSet("sq", 0);
    expect(quest.state.progress.checks[0].sq).toEqual([false, false, false]);
    // Deshacer todas de golpe sigue siendo «Reiniciar ejercicio».
    quest.toggleSet("sq", 0);
    quest.toggleSet("sq", 1);
    quest.toggleSet("sq", 2);
    quest.resetExercise("sq");
    expect(quest.state.progress.checks[0].sq).toEqual([false, false, false]);
    quest.clear();
  });

  test("toggleSet recupera checks antiguos con nulls sin propagarlos", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState({
      progress: {
        current: 0,
        completed: {},
        checks: { 0: { sq: [null, null, true] } },
      } as unknown as QuestState["progress"],
    });
    quest.toggleSet("sq", 0);
    expect(quest.state.progress.checks[0].sq).toEqual([true, false, true]);
    quest.clear();
  });

  test("load normaliza checks guardados con nulls a booleanos densos", async () => {
    const legacy = questState({
      progress: {
        current: 0,
        completed: {},
        checks: { 0: { sq: [null, true] } },
      } as unknown as QuestState["progress"],
    });
    mockFetch(() => ({ status: 200, body: { state: legacy } }));
    const quest = new QuestStore();
    await quest.load();
    expect(quest.state?.progress.checks[0].sq).toEqual([false, true]);
  });

  test("normalizeChecks descarta basura y densifica nulls y huecos", () => {
    expect(normalizeChecks(null)).toEqual({});
    expect(normalizeChecks(undefined)).toEqual({});
    expect(normalizeChecks("x")).toEqual({});
    expect(normalizeChecks({ 0: null, 1: { sq: "no-array", bp: [true, null] } })).toEqual({
      1: { sq: [], bp: [true, false] },
    });
    const sparse: boolean[] = [];
    sparse[2] = true;
    expect(normalizeChecks({ 0: { sq: sparse } })).toEqual({ 0: { sq: [false, false, true] } });
  });

  test("completeCurrentSession suma XP, avanza y al final entra en regeneración", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState();
    const first = quest.completeCurrentSession(new Date(2026, 11, 28, 10));
    expect(first).toEqual({ xp: 100, isBoss: false, isLast: false });
    expect(quest.state.xp).toBe(100);
    expect(quest.completedCount).toBe(1);
    expect(quest.currentSession?.idx).toBe(1);

    quest.state = questState({
      progress: { current: 23, completed: {}, checks: {} },
      xp: 2000,
    });
    const lastAt = new Date(2027, 2, 1, 10);
    const last = quest.completeCurrentSession(lastAt);
    expect(last).toEqual({ xp: 250, isBoss: true, isLast: true });
    expect(quest.state.phase).toBe("regen");
    expect(quest.state.regenStart).toBe(lastAt.toISOString());
    expect(quest.currentSession).toBeNull();
    quest.clear();
  });

  test("bloqueo por día planeado: ni Hecha ni completar antes; atrasada sí y recalcula", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    // Inicio domingo 27: S1 planeada lunes 28.
    quest.state = questState();
    quest.toggleSet("sq", 0, new Date(2026, 11, 27, 12));
    expect(quest.state.progress.checks[0]?.sq ?? []).toEqual([]);
    expect(quest.completeCurrentSession(new Date(2026, 11, 27, 12))).toBeNull();
    // Atrasada el martes 29: disponible, se marca y se completa;
    // su fecha real deja S2 para el viernes 1.
    quest.toggleSet("sq", 0, new Date(2026, 11, 29, 12));
    expect(quest.state.progress.checks[0].sq[0]).toBe(true);
    expect(quest.completeCurrentSession(new Date(2026, 11, 29, 19))?.xp).toBe(100);
    quest.toggleSet("sq", 0, new Date(2026, 11, 30, 12));
    expect(quest.state.progress.checks[1]?.sq ?? []).toEqual([]);
    quest.toggleSet("sq", 0, new Date(2027, 0, 1, 12));
    expect(quest.state.progress.checks[1].sq[0]).toBe(true);
    quest.clear();
  });

  test("startNextCycle sube máximos +2,5/+5, ciclo+1 y reinicia progreso", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState({ phase: "regen", progress: { current: 24, completed: { 0: { date: "x", xp: 100 } }, checks: {} } });
    quest.startNextCycle();
    expect(quest.state.profile.cycle).toBe(2);
    expect(quest.state.phase).toBe("training");
    expect(quest.state.exercises[0].rm5).toBe(95); // tren inferior +5
    expect(quest.state.exercises[1].rm5).toBe(65); // tren superior +2,5
    expect(quest.completedCount).toBe(0);
    quest.clear();
  });

  test("addWeight y setTheme actualizan el estado; peso inválido se ignora", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState();
    quest.addWeight(78.5, new Date("2026-12-27T10:00:00Z"));
    quest.addWeight(0);
    expect(quest.state.weightLogs).toEqual([{ date: "2026-12-27T10:00:00.000Z", kg: 78.5 }]);
    quest.setTheme("dark");
    expect(quest.state.theme).toBe("dark");
    quest.clear();
  });

  test("apply programa el guardado con debounce y flush avisa del éxito", async () => {
    vi.useFakeTimers();
    const fetchMock = mockFetch(() => ({ status: 200, body: { ok: true } }));
    const onSaved = vi.fn();
    const quest = new QuestStore({ onSaved });
    quest.apply(questState(), "Guardado");
    quest.apply(questState({ xp: 5 }), "Guardado");
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(350);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onSaved).toHaveBeenCalledWith("Guardado");
    expect(quest.saving).toBe(false);
  });

  test("flush con 401 expira la sesión; con otro error avisa del mensaje", async () => {
    const onSessionExpired = vi.fn();
    const onSaveError = vi.fn();
    mockFetch(() => ({ status: 401, body: { error: { code: "UNAUTHORIZED", message: "Caducada" } } }));
    const quest = new QuestStore({ onSessionExpired, onSaveError });
    quest.state = questState();
    await quest.flush();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);

    mockFetch(() => ({ status: 500, body: { error: { code: "INTERNAL", message: "Fallo interno" } } }));
    await quest.flush();
    expect(onSaveError).toHaveBeenCalledWith("Fallo interno");
  });

  test("hardReset borra el estado en el servidor y en memoria (reset histórico)", async () => {
    const fetchMock = mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState();
    await quest.hardReset();
    expect(quest.state).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/state",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  test("autorun observa el XP al completar sesiones", () => {
    vi.useFakeTimers();
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const quest = new QuestStore();
    quest.state = questState();
    const seen: number[] = [];
    const dispose = autorun(() => seen.push(quest.state?.xp ?? -1));
    quest.completeCurrentSession();
    dispose();
    expect(seen).toEqual([0, 100]);
    quest.clear();
  });
});

describe("RootStore", () => {
  test("conecta quest con toast y auth: guardar avisa, 401 cierra sesión", async () => {
    const root = new RootStore();
    root.auth.setUser(user);
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    root.quest.state = questState();
    root.quest.apply(questState(), "Cambios guardados");
    await root.quest.flush();
    expect(root.toast.items.map((t) => t.message)).toContain("Cambios guardados");

    mockFetch(() => ({ status: 401, body: { error: { code: "UNAUTHORIZED", message: "Caducada" } } }));
    root.quest.state = questState();
    await root.quest.flush();
    expect(root.auth.user).toBeNull();
    expect(root.quest.state).toBeNull();
    expect(root.toast.items.map((t) => t.message)).toContain("Tu sesión ha caducado. Entra otra vez.");
    root.ui.dispose();
  });

  test("hardResetQuest borra la quest y las fotos de progreso en memoria", async () => {
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const root = new RootStore();
    root.quest.state = questState();
    root.progress.photos = [
      {
        id: "c1-s0",
        cycle: 1,
        block: 0,
        session: 0,
        url: "/api/progress-photos/c1-s0?v=1",
        contentType: "image/webp",
        width: 900,
        height: 1200,
        size: 1234,
        createdAt: "2026-12-27T10:00:00.000Z",
        updatedAt: "2026-12-27T10:00:00.000Z",
      },
    ];
    root.progress.loaded = true;
    await root.hardResetQuest();
    expect(root.quest.state).toBeNull();
    expect(root.progress.photos).toEqual([]);
    expect(root.progress.loaded).toBe(false);
    root.ui.dispose();
  });

  test("hardResetQuest: si el servidor falla, las fotos no se limpian", async () => {
    mockFetch(() => ({ status: 500, body: { error: { code: "INTERNAL", message: "Fallo" } } }));
    const root = new RootStore();
    root.quest.state = questState();
    root.progress.loaded = true;
    await expect(root.hardResetQuest()).rejects.toThrow();
    expect(root.progress.loaded).toBe(true);
    root.ui.dispose();
  });

  test("softResetQuest conserva ejercicios/máximos y borra progreso, peso y fotos", async () => {
    const calls: { url: string; method: string; body?: QuestState }[] = [];
    const photo = {
      id: "c3-s5", cycle: 3, block: 0, session: 5,
      url: "/api/progress-photos/c3-s5?v=1", contentType: "image/webp",
      width: 900, height: 1200, size: 1234,
      createdAt: "2026-12-20T10:00:00.000Z", updatedAt: "2026-12-20T10:00:00.000Z",
    };
    mockFetch((url, init) => {
      calls.push({
        url,
        method: init?.method ?? "GET",
        body: init?.body ? (JSON.parse(String(init.body)) as QuestState) : undefined,
      });
      if (url === "/api/state" && init?.method === "PUT") {
        return { status: 200, body: { state: JSON.parse(String(init.body)) } };
      }
      if (url === "/api/progress-photos") return { status: 200, body: { photos: [photo] } };
      return { status: 200, body: { ok: true } };
    });
    const root = new RootStore();
    root.quest.state = questState({
      profile: { name: "Stefano", variant: "full", negatives: true, decond: 12, cycle: 3 },
      progress: {
        current: 6,
        completed: { 0: { date: "2026-12-20T10:00:00.000Z", xp: 100 } },
        checks: { 6: { sq: [true, false] } },
      },
      xp: 900,
      weightLogs: [{ date: "2026-12-20T10:00:00.000Z", kg: 78.5 }],
      theme: "dark",
    });
    // Las fotos ni siquiera estaban cargadas en memoria: el soft
    // reset trae la lista autoritativa del servidor y las borra.
    await root.softResetQuest();
    const put = calls.find((c) => c.url === "/api/state" && c.method === "PUT");
    expect(put?.body?.profile).toMatchObject({
      name: "Stefano", variant: "full", negatives: true, decond: 12, cycle: 1,
    });
    // El ciclo reiniciado ancla su calendario en la fecha local de hoy.
    expect(put?.body?.profile.cycleStartDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(put?.body?.exercises).toEqual(
      questState().exercises.map((e, order) => ({ ...e, order }))
    );
    expect(put?.body?.progress).toEqual({ current: 0, completed: {}, checks: {} });
    expect(put?.body?.xp).toBe(0);
    expect(put?.body?.weightLogs).toEqual([]);
    expect(put?.body?.theme).toBe("dark");
    expect(calls).toContainEqual(
      expect.objectContaining({ url: "/api/progress-photos/c3-s5", method: "DELETE" })
    );
    expect(root.quest.state?.profile.cycle).toBe(1);
    expect(root.quest.completedCount).toBe(0);
    expect(root.progress.photos).toEqual([]);
    root.ui.dispose();
  });

  test("softResetQuest: si una foto no se borra, avisa y repetirlo lo termina", async () => {
    const photo = {
      id: "c1-s0", cycle: 1, block: 0, session: 0,
      url: "/api/progress-photos/c1-s0?v=1", contentType: "image/webp",
      width: 900, height: 1200, size: 1234,
      createdAt: "2026-12-20T10:00:00.000Z", updatedAt: "2026-12-20T10:00:00.000Z",
    };
    mockFetch((url, init) => {
      if (url === "/api/state" && init?.method === "PUT") {
        return { status: 200, body: { state: JSON.parse(String(init.body)) } };
      }
      if (url === "/api/progress-photos") return { status: 200, body: { photos: [photo] } };
      return { status: 500, body: { error: { code: "INTERNAL", message: "Fallo" } } };
    });
    const root = new RootStore();
    root.quest.state = questState({ xp: 500 });
    await expect(root.softResetQuest()).rejects.toThrow(/Repite el soft reset/);
    // El progreso ya quedó prístino; la foto que falló sigue visible.
    expect(root.quest.state?.xp).toBe(0);
    expect(root.progress.photos.map((p) => p.id)).toEqual(["c1-s0"]);
    root.ui.dispose();
  });

  test("logout limpia quest, pestaña, hoja y celebración", async () => {
    mockFetch(() => ({ status: 200, body: { ok: true } }));
    const root = new RootStore();
    root.auth.setUser(user);
    root.quest.state = questState();
    root.ui.setTab("ajustes");
    root.ui.openSheet(3);
    root.ui.showCelebrate({ xp: 100, title: "x", msg: "y" });
    await root.logout();
    expect(root.auth.user).toBeNull();
    expect(root.quest.state).toBeNull();
    expect(root.ui.tab).toBe("mapa");
    expect(root.ui.sheetSessionIdx).toBeNull();
    expect(root.ui.celebrate).toBeNull();
    root.ui.dispose();
  });
});
