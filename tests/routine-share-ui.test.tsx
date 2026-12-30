// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useRoutes } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ToastProvider } from "../src/components/Toasts.js";
import type { QuestState } from "../src/lib/types.js";
import { routes } from "../src/routes/routes.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * UI v1.9.0: asa de arrastre en la sesión (máquina ocupada),
 * compartir rutina desde Misión y página pública /rutina/:code.
 */

const state: QuestState = {
  profile: { name: "Stefano", variant: "full", negatives: false, decond: 12, cycle: 1 },
  exercises: [
    { id: "squat", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90, order: 0 },
    { id: "bench", name: "Press banca", group: "upper", sets: 3, rm15: 40, rm10: 50, rm5: 62.5, order: 1 },
  ],
  progress: { current: 0, completed: {}, checks: { "0": { squat: [true, false] } } },
  xp: 0,
  weightLogs: [],
  phase: "training",
  regenStart: null,
  theme: "auto",
  createdAt: "2026-12-29T10:00:00.000Z",
  medals: {},
  stats: { tonnageKg: 0 },
};

function TestApp() {
  return useRoutes(routes);
}

function renderAt(path: string, withQuest = true) {
  const store = new RootStore();
  store.auth.config = { googleClientId: "test", googleIosClientId: null, emailConfirmation: false };
  store.auth.loading = false;
  store.auth.setUser({ id: "google:stefano", name: "Stefano", provider: "google" } as never);
  if (withQuest) store.quest.state = structuredClone(state);
  render(
    <StoresProvider store={store}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <TestApp />
        </MemoryRouter>
      </ToastProvider>
    </StoresProvider>
  );
  return store;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("reordenar en la sesión", () => {
  test("asa visible por ejercicio y flechas de teclado reordenan sin perder series", async () => {
    const store = renderAt("/mision");
    const handle = await screen.findByRole("button", {
      name: /Arrastrar Press banca para reordenar/,
    });
    expect(screen.getByText(/máquina está ocupada/)).toBeTruthy();
    // Asa aprobada: sección derecha de la caja, tres rayas claras,
    // después de los kilos y sin tocar el resto de la tarjeta.
    const card = handle.closest("[data-exercise-card]")!;
    expect(card.classList.contains("exercise-card")).toBe(true);
    // Solo las tres rayas agarran: el asa vive en la zona derecha
    // pero su zona táctil es solo el botón de las rayas, para que
    // el scroll normal sobre el resto no active el reordenado.
    expect(handle.parentElement?.classList.contains("drag-zone")).toBe(true);
    expect(handle.parentElement?.parentElement).toBe(card);
    expect(handle.parentElement?.previousElementSibling?.classList.contains("exercise-card-main")).toBe(true);
    expect(handle.querySelectorAll("path")).toHaveLength(3);
    fireEvent.keyDown(handle, { key: "ArrowUp" });
    expect(store.quest.state!.exercises.map((e) => [e.id, e.order])).toEqual([
      ["bench", 0],
      ["squat", 1],
    ]);
    expect(store.quest.state!.progress.checks["0"].squat).toEqual([true, false]);
  });

  test("compartir rutina crea el enlace desde Misión", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          share: {
            code: "codigo-de-prueba",
            sharedBy: "Stefano",
            variant: "full",
            negatives: false,
            decond: 12,
            exercises: [],
            createdAt: "2026-12-29T21:45:00.000Z",
            expiresAt: "2027-01-28T21:45:00.000Z",
          },
        }),
      }))
    );
    renderAt("/mision");
    const buttons = await screen.findAllByRole("button", { name: "Compartir mi rutina" });
    fireEvent.click(buttons[0]);
    expect(await screen.findByDisplayValue(/\/rutina\/codigo-de-prueba$/)).toBeTruthy();
  });
});

describe("descanso entre series de 3 minutos", () => {
  test("Hecha secuencial: descanso bloquea restantes, cancelar o terminar habilita la siguiente", async () => {
    renderAt("/mision");
    // Secuencial desde el inicio: Serie 2 y 3 de Press banca
    // bloqueadas hasta hacer la Serie 1 y descansar.
    expect((screen.getAllByRole("button", { name: /Serie 2/ })[1] as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: /Serie 3/ }) as HTMLButtonElement).disabled).toBe(true);
    const setButtons = await screen.findAllByRole("button", { name: /Serie 1/ });
    fireEvent.click(setButtons[0]);
    expect(await screen.findByText("Descanso entre series")).toBeTruthy();
    expect(screen.getByText("3:00")).toBeTruthy();
    // Aparece justo encima del ejercicio activo (Press banca),
    // entre el anterior y este, no al principio de Misión.
    const timer = screen.getByRole("timer");
    expect(timer.className).toContain("rest-timer-inline");
    const activeCard = document.querySelector('[data-exercise-card="bench"]');
    expect(activeCard).toBeTruthy();
    expect(timer.compareDocumentPosition(activeCard!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(timer.nextElementSibling).toBe(activeCard);
    // Ajuste al vuelo: preset 2 min reinicia y guarda la preferencia.
    fireEvent.click(screen.getByRole("button", { name: "2 min" }));
    expect(screen.getByText("2:00")).toBeTruthy();
    expect(window.localStorage.getItem("hst-quest:rest-seconds")).toBe("120");
    fireEvent.click(screen.getByRole("button", { name: "+30 s" }));
    expect(screen.getByText("2:30")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "−30 s" }));
    expect(screen.getByText("2:00")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(screen.getByRole("button", { name: "Seguir" })).toBeTruthy();
    // En pausa sigue bloqueando Serie 2 y 3 de este ejercicio.
    expect((screen.getAllByRole("button", { name: /Serie 2/ })[1] as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: /Serie 3/ }) as HTMLButtonElement).disabled).toBe(true);
    // Cancelar habilita solo la siguiente (Serie 2), no la 3.
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText("Descanso entre series")).toBeNull();
    expect((screen.getAllByRole("button", { name: /Serie 2/ })[1] as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole("button", { name: /Serie 3/ }) as HTMLButtonElement).disabled).toBe(true);
    // Serie 2 hecha: nuevo descanso y Serie 3 bloqueada hasta
    // que la cuenta termina (aquí, −30 s hasta 0).
    fireEvent.click(screen.getAllByRole("button", { name: /Serie 2/ })[1]);
    expect(await screen.findByText("Descanso entre series")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Serie 3/ }) as HTMLButtonElement).disabled).toBe(true);
    for (let i = 0; i < 6; i += 1) {
      fireEvent.click(screen.getByRole("button", { name: "−30 s" }));
    }
    expect(screen.getByText("A por la siguiente")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Serie 3/ }) as HTMLButtonElement).disabled).toBe(false);
    // Al completar el ejercicio (Press banca, última serie) la
    // cuenta se detiene: ya no hay descanso entre series.
    fireEvent.click(screen.getByRole("button", { name: /Serie 3/ }));
    expect(screen.queryByText("Descanso entre series")).toBeNull();
  });

  test("reset por ejercicio: estado 0, cronómetro fuera y secuencial desde Serie 1", async () => {
    renderAt("/mision");
    const setButtons = await screen.findAllByRole("button", { name: /Serie 1/ });
    fireEvent.click(setButtons[0]);
    expect(await screen.findByText("Descanso entre series")).toBeTruthy();
    // Journey de Stefano: cancelar el cronómetro corriendo y
    // después reiniciar el ejercicio al estado cero.
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText("Descanso entre series")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Reiniciar Press banca/ }));
    expect(screen.queryByText("Descanso entre series")).toBeNull();
    expect(screen.queryByRole("button", { name: /Reiniciar Press banca/ })).toBeNull();
    const serie1 = screen.getAllByRole("button", { name: /Serie 1/ });
    expect((serie1[0] as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getAllByRole("button", { name: /Serie 2/ })[1] as HTMLButtonElement).disabled).toBe(true);
    // Solo queda la Hecha previa de Sentadilla: reset no toca
    // otros ejercicios.
    expect(screen.getAllByText("Hecha")).toHaveLength(1);
    // Tras el reset, marcar la Serie 1 vuelve a mostrar el
    // cronómetro entre el anterior y el activo, con la Serie 2
    // bloqueada hasta terminar o cancelar.
    fireEvent.click(serie1[0]);
    expect(await screen.findByText("Descanso entre series")).toBeTruthy();
    const timer = screen.getByRole("timer");
    const activeCard = document.querySelector('[data-exercise-card="bench"]');
    expect(timer.nextElementSibling).toBe(activeCard);
    expect((screen.getAllByRole("button", { name: /Serie 2/ })[1] as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText("Descanso entre series")).toBeNull();
    expect((screen.getAllByRole("button", { name: /Serie 2/ })[1] as HTMLButtonElement).disabled).toBe(false);
  });

  test("deshacer secuencial inverso 3→2→1 sin romper el cronómetro", async () => {
    renderAt("/mision");
    const benchSets = () =>
      Array.from(
        document.querySelectorAll<HTMLButtonElement>('[data-exercise-card="bench"] .set')
      );
    // Hecha 1 → cronómetro entre anterior y activo; cancelar
    // habilita solo la Serie 2. Igual con la Serie 2.
    fireEvent.click(benchSets()[0]);
    expect(await screen.findByText("Descanso entre series")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(benchSets()[1]);
    expect(await screen.findByText("Descanso entre series")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(benchSets()[2]);
    expect(screen.queryByText("Descanso entre series")).toBeNull();
    // Con 3 Hecha solo se puede deshacer la 3: la 1 y la 2
    // siguen Hecha pero bloqueadas.
    expect(benchSets().map((b) => b.disabled)).toEqual([true, true, false]);
    expect(benchSets().map((b) => b.textContent)).toEqual(["Hecha", "Hecha", "Hecha"]);
    fireEvent.click(benchSets()[2]);
    expect(benchSets().map((b) => b.disabled)).toEqual([true, false, false]);
    fireEvent.click(benchSets()[1]);
    expect(benchSets().map((b) => b.disabled)).toEqual([false, false, true]);
    // Deshacer la última con el cronómetro corriendo lo detiene
    // y deja la serie lista para rehacer, sin romper el journey.
    fireEvent.click(benchSets()[1]);
    expect(await screen.findByText("Descanso entre series")).toBeTruthy();
    fireEvent.click(benchSets()[1]);
    expect(screen.queryByText("Descanso entre series")).toBeNull();
    expect(benchSets().map((b) => b.disabled)).toEqual([false, false, true]);
    // Deshacer todas de golpe: solo «Reiniciar ejercicio».
    fireEvent.click(screen.getByRole("button", { name: /Reiniciar Press banca/ }));
    expect(benchSets().map((b) => b.disabled)).toEqual([false, true, true]);
    expect(benchSets().map((b) => b.textContent)).toEqual(["Serie 1", "Serie 2", "Serie 3"]);
  });
});

describe("página de rutina compartida", () => {
  test("muestra la estructura y pide los pesos de quien recibe", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          share: {
            code: "codigo-de-prueba",
            sharedBy: "Stefano",
            variant: "full",
            negatives: false,
            decond: 12,
            exercises: [
              { name: "Sentadilla", group: "lower", sets: 2, order: 0 },
              { name: "Press banca", group: "upper", sets: 2, order: 1 },
            ],
            createdAt: "2026-12-29T21:45:00.000Z",
            expiresAt: "2027-01-28T21:45:00.000Z",
          },
        }),
      }))
    );
    renderAt("/rutina/codigo-de-prueba", false);
    expect(await screen.findByText(/te comparte su rutina/)).toBeTruthy();
    expect(screen.getByLabelText("Sentadilla 15RM kg")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cargar esta rutina" })).toBeTruthy();
  });
});
