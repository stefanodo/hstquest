// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { NavigationMenu } from "../src/components/NavigationMenu.js";
import { ToastProvider } from "../src/components/Toasts.js";
import type { QuestState } from "../src/lib/types.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";
import { routes } from "../src/routes/routes.js";
import { useRoutes } from "react-router";

/*
 * Tests de rutas (React Router): rutas protegidas que redirigen a
 * /login sin sesión, páginas lazy que cargan por ruta y menú de
 * navegación con estado activo según la ruta. Regla del proyecto:
 * todo cambio crea sus tests en el mismo commit.
 */

const user = { id: "demo:stefano", name: "Stefano", provider: "demo" as const };

const state: QuestState = {
  profile: { name: "Stefano", variant: "full", negatives: false, decond: 12, cycle: 1 },
  exercises: [{ id: "sq", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 }],
  progress: { current: 0, completed: {}, checks: {} },
  xp: 0,
  weightLogs: [],
  phase: "training",
  regenStart: null,
  theme: "auto",
  createdAt: "2026-12-27T00:00:00.000Z",
};

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="ruta">{location.pathname}</output>;
}

function TestApp({ store, initialPath }: { store: RootStore; initialPath: string }) {
  const element = useRoutes(routes);
  return (
    <>
      <LocationProbe />
      {element}
    </>
  );
}

function renderApp(store: RootStore, initialPath: string) {
  return render(
    <StoresProvider store={store}>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <TestApp store={store} initialPath={initialPath} />
        </MemoryRouter>
      </ToastProvider>
    </StoresProvider>
  );
}

function readyStore(withQuest = true): RootStore {
  const store = new RootStore();
  store.auth.config = { googleClientId: null, googleIosClientId: null, emailConfirmation: false };
  store.auth.loading = false;
  store.auth.setUser(user);
  if (withQuest) store.quest.state = state;
  return store;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  /* jsdom no trae ResizeObserver; Radix Slider lo necesita al montar. */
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

describe("Rutas protegidas", () => {
  test("sin sesión, /mision redirige a /login", async () => {
    const store = new RootStore();
    store.auth.config = { googleClientId: null, googleIosClientId: null, emailConfirmation: false };
    store.auth.loading = false;
    renderApp(store, "/mision");
    await waitFor(() => expect(screen.getByTestId("ruta").textContent).toBe("/login"));
    // Login es lazy: la landing no descarga su chunk hasta entrar.
    expect(await screen.findByText("Entra en tu cuenta")).toBeTruthy();
    store.ui.dispose();
  });

  test("con sesión, /login redirige a /mapa", async () => {
    const store = readyStore();
    renderApp(store, "/login");
    await waitFor(() => expect(screen.getByTestId("ruta").textContent).toBe("/mapa"));
    store.ui.dispose();
  });

  test("las rutas desconocidas muestran la página 404, nunca el login", async () => {
    const store = readyStore();
    renderApp(store, "/no-existe");
    expect(await screen.findByText("Esta serie")).toBeTruthy();
    expect(screen.getByTestId("ruta").textContent).toBe("/no-existe");
    expect(screen.getByRole("link", { name: "Volver a entrenar" }).getAttribute("href")).toBe("/");
    store.ui.dispose();
  });

  test("sin quest creada, la ruta protegida muestra la configuración inicial", async () => {
    const store = readyStore(false);
    renderApp(store, "/heroe");
    expect(await screen.findByText("Prepara la aventura.")).toBeTruthy();
    store.ui.dispose();
  });
});

describe("Páginas lazy por ruta", () => {
  test("/mapa carga la página Mapa con el menú de navegación", async () => {
    const store = readyStore();
    renderApp(store, "/mapa");
    expect(await screen.findByText("Actividad")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Navegación principal" })).toBeTruthy();
    store.ui.dispose();
  });

  test("/mision carga la misión del día con sus kilos", async () => {
    const store = readyStore();
    renderApp(store, "/mision");
    expect(await screen.findByText("Misión del día · Bloque 1 · Pro")).toBeTruthy();
    expect(screen.getByText("Sentadilla")).toBeTruthy();
    store.ui.dispose();
  });

  test("/ajustes carga la cuenta y el ciclo", async () => {
    const store = readyStore();
    renderApp(store, "/ajustes");
    expect(await screen.findByText("Tu ciclo")).toBeTruthy();
    expect(screen.getByText("Guardar cambios")).toBeTruthy();
    store.ui.dispose();
  });
});

describe("NavigationMenu", () => {
  test("marca activa la ruta actual y navega al tocar otra", async () => {
    const store = readyStore();
    renderApp(store, "/mapa");
    const mapa = await screen.findByRole("link", { name: /Mapa/ });
    expect(mapa.className).toContain("on");
    expect(screen.getByRole("link", { name: /Misión/ }).className).not.toContain("on");

    await userEvent.click(screen.getByRole("link", { name: /Héroe/ }));
    await waitFor(() => expect(screen.getByTestId("ruta").textContent).toBe("/heroe"));
    expect(await screen.findByText("Medallas")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Héroe/ }).className).toContain("on");
    store.ui.dispose();
  });

  test("el menú es un componente propio con los cuatro destinos", () => {
    render(
      <MemoryRouter initialEntries={["/ajustes"]}>
        <NavigationMenu />
      </MemoryRouter>
    );
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/mapa", "/mision", "/heroe", "/ajustes"]);
    expect(screen.getByRole("link", { name: /Ajustes/ }).className).toContain("on");
  });
});
