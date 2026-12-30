// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, useRoutes } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ToastProvider } from "../src/components/Toasts.js";
import type { QuestState } from "../src/lib/types.js";
import { routes } from "../src/routes/routes.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Descansos y fin de semana en el Mapa (petición de Stefano):
 * se ven en el recorrido entre sesiones como semana real, sin
 * ser sesiones ni botones, y sin dar XP. Paridad iOS en
 * HSTLogic.mapPath + MapaView.restRow.
 */

const state: QuestState = {
  profile: { name: "Stefano", variant: "full", negatives: false, decond: 12, cycle: 1, cycleStartDate: "2026-12-28" },
  exercises: [{ id: "sq", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 }],
  progress: { current: 0, completed: {}, checks: {} },
  xp: 0,
  weightLogs: [],
  phase: "training",
  regenStart: null,
  theme: "auto",
  createdAt: "2026-12-27T00:00:00.000Z",
};

function TestApp() {
  return useRoutes(routes);
}

function renderMapa(route = "/mapa", patch: Partial<QuestState> = {}) {
  const store = new RootStore();
  store.auth.config = { googleClientId: null, googleIosClientId: null, emailConfirmation: false };
  store.auth.loading = false;
  store.auth.setUser({ id: "demo:stefano", name: "Stefano", provider: "demo" });
  store.quest.state = { ...state, ...patch };
  render(
    <StoresProvider store={store}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <TestApp />
        </MemoryRouter>
      </ToastProvider>
    </StoresProvider>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Descansos en el Mapa", () => {
  test("se ven descanso y fin de semana entre sesiones, sin ser botones", async () => {
    renderMapa();
    expect(await screen.findAllByText("Descanso")).toHaveLength(12);
    expect(screen.getAllByText("Fin de semana")).toHaveLength(5);
    expect(screen.getAllByText(/Día libre · Cardio, estiramientos, ejercicio suave o descanso/)).toHaveLength(12);
    expect(screen.getAllByText(/Cardio, estiramientos, ejercicio suave o descanso/)).toHaveLength(17);
    // Las sesiones reales siguen siendo botones; los descansos no.
    expect(screen.getAllByRole("button", { name: /Sesión 1 de 6/ })).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Descanso/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Fin de semana/ })).toBeNull();
    // Fechas reales lun/mié/vie visibles en sesiones y descansos.
    expect(screen.getAllByText(/28 dic/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/29 dic/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2 ene/).length).toBeGreaterThan(0);
  });

  test("sesión bloqueada hasta su día planeado en Mapa y Misión", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 28, 12));
    const lockedState: Partial<QuestState> = {
      profile: { ...state.profile, cycleStartDate: "2026-12-29" },
    };
    renderMapa("/mapa", lockedState);
    expect(await screen.findByText(/Bloqueada hasta el/)).toBeTruthy();
    cleanup();
    renderMapa("/mision", lockedState);
    expect(await screen.findByText(/Sesión bloqueada hasta el/)).toBeTruthy();
    for (const button of screen.getAllByRole("button", { name: /Serie 1/ })) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    }
    vi.useRealTimers();
  });

  test("paridad iOS: mapPath y restRow en el sendero del Mapa", () => {
    const logic = readFileSync("ios/HSTQuest/Models/HSTLogic.swift", "utf8");
    const mapa = readFileSync("ios/HSTQuest/Views/MapaView.swift", "utf8");
    expect(logic).toContain("static func mapPath(");
    expect(logic).toContain("case rest(block: Int, afterStep: Int, weekend: Bool, date: String, endDate: String)");
    expect(mapa).toContain("HSTLogic.mapPath(profile: quest.profile, startDate:");
    expect(mapa).toContain("restRow(weekend: weekend, date: date, endDate: endDate)");
    expect(mapa).toContain("Fin de semana");
    expect(mapa).toContain("Día libre · Cardio, estiramientos, ejercicio suave o descanso");
    expect(logic).toContain("static func cycleStartDate(");
    expect(mapa).toContain("HSTLogic.cycleStartDate(quest: quest)");
  });
});
