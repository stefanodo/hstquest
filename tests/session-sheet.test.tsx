// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useRoutes } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ToastProvider } from "../src/components/Toasts.js";
import type { QuestState } from "../src/lib/types.js";
import { routes } from "../src/routes/routes.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Tests de la hoja de detalle de sesión (Radix Dialog).
 *
 * Regresión del salto al abrir: la hoja se centraba con
 * transform:translateX(-50%) y la animación de entrada sobrescribía
 * `transform`, así que durante la animación quedaba media pantalla
 * fuera por la derecha (medido: x=195 en 390px) y al terminar saltaba
 * a x=0. El centrado debe vivir fuera de `transform`
 * (left/right + margin-inline) y la animación solo puede mover
 * translate3d/opacity, con salida animada y reduced-motion.
 * Regla del proyecto: todo cambio crea sus tests en el mismo commit.
 */

const css = readFileSync("src/styles.css", "utf8");

function rule(selector: string): string {
  const match = css.match(new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\{([^}]*)\\}"));
  if (!match) throw new Error(`Regla no encontrada: ${selector}`);
  return match[1];
}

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

async function clickSession(step: number) {
  /* Hay un «Sesión N de 6» por bloque; el primero es el del bloque 1. */
  const buttons = await screen.findAllByRole("button", { name: new RegExp(`Sesión ${step} de 6`) });
  await userEvent.click(buttons[0]);
}

function TestApp() {
  return useRoutes(routes);
}

function renderMapa() {
  const store = new RootStore();
  store.auth.config = { googleClientId: null, googleIosClientId: null, emailConfirmation: false };
  store.auth.loading = false;
  store.auth.setUser({ id: "demo:stefano", name: "Stefano", provider: "demo" });
  store.quest.state = state;
  render(
    <StoresProvider store={store}>
      <ToastProvider>
        <MemoryRouter initialEntries={["/mapa"]}>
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

describe("CSS de la hoja: sin salto al abrir ni al cerrar", () => {
  test("el centrado no usa transform (la animación lo sobrescribiría)", () => {
    const radixSheet = rule(".radix-sheet");
    expect(radixSheet).toContain("left:0");
    expect(radixSheet).toContain("right:0");
    expect(radixSheet).toContain("margin-inline:auto");
    expect(radixSheet).not.toContain("translateX(-50%)");
    expect(radixSheet).not.toContain("transform");
  });

  test("entrada y salida animan solo translate3d y opacity, con easing suave", () => {
    expect(rule('.sheet[data-state="open"]')).toContain("animation:sheet-up");
    expect(rule('.sheet[data-state="open"]')).toContain("cubic-bezier(.22,1,.36,1)");
    expect(rule('.sheet[data-state="closed"]')).toContain("animation:sheet-down");
    expect(css).toContain("@keyframes sheet-up{from{transform:translate3d(0,48px,0);opacity:0}");
    expect(css).toContain("@keyframes sheet-down{");
    expect(css).toContain("to{transform:translate3d(0,48px,0);opacity:0}");
    expect(rule(".sheet")).toContain("will-change:transform,opacity");
  });

  test("el overlay funde al abrir y al cerrar, y se respeta reduced-motion", () => {
    expect(rule('.sheet-back[data-state="open"]')).toContain("sheet-fade-in");
    expect(rule('.sheet-back[data-state="closed"]')).toContain("sheet-fade-out");
    expect(css).toContain("@media (prefers-reduced-motion:reduce){.sheet,.sheet-back{animation:none}}");
  });
});

describe("Hoja de detalle de sesión", () => {
  test("al tocar una sesión se abre con sus kilos y estado open", async () => {
    const store = renderMapa();
    await clickSession(1);

    const dialog = await screen.findByRole("dialog");
    expect(dialog.className).toContain("sheet");
    expect(dialog.className).toContain("radix-sheet");
    expect(dialog.getAttribute("data-state")).toBe("open");
    expect(screen.getByRole("heading", { name: "Sesión 1 de 6" })).toBeTruthy();
    expect(screen.getByText(/Escalera al 70% del 15RM/)).toBeTruthy();
    expect(screen.getByText("42 kg")).toBeTruthy();
    expect(document.querySelector(".sheet-back")?.getAttribute("data-state")).toBe("open");
    store.ui.dispose();
  });

  test("cierra con el botón Cerrar y reabre otra sesión sin arrastrar la anterior", async () => {
    const store = renderMapa();
    await clickSession(1);
    expect(await screen.findByRole("dialog")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(store.ui.sheetSessionIdx).toBeNull());

    await clickSession(2);
    expect(await screen.findByRole("heading", { name: "Sesión 2 de 6" })).toBeTruthy();
    expect(screen.getByText(/Escalera al 76% del 15RM/)).toBeTruthy();
    store.ui.dispose();
  });

  test("cierra con Escape (accesibilidad Radix intacta)", async () => {
    const store = renderMapa();
    await clickSession(1);
    expect(await screen.findByRole("dialog")).toBeTruthy();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(store.ui.sheetSessionIdx).toBeNull());
    store.ui.dispose();
  });
});
