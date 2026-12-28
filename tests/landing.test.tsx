// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MemoryRouter, useLocation, useRoutes } from "react-router";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ToastProvider } from "../src/components/Toasts.js";
import type { QuestState } from "../src/lib/types.js";
import { routes } from "../src/routes/routes.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Tests de la landing pública: primera vista antes de la app.
 * Orden acordado: invitar a entrenar y destacar que es gratis
 * primero; el plan Plus después, presente sin empujar. Con
 * sesión, la raíz va directa a la misión sin pasar por la landing.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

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

function renderRoot(store: RootStore) {
  function TestApp() {
    const element = useRoutes(routes);
    return (
      <>
        <LocationProbe />
        {element}
      </>
    );
  }
  return render(
    <StoresProvider store={store}>
      <ToastProvider>
        <MemoryRouter initialEntries={["/"]}>
          <TestApp />
        </MemoryRouter>
      </ToastProvider>
    </StoresProvider>
  );
}

function guestStore(): RootStore {
  const store = new RootStore();
  store.auth.config = { googleClientId: null, demoEnabled: true };
  store.auth.loading = false;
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

describe("Landing pública en la raíz", () => {
  test("sin sesión muestra el pitch, gratis destacado y el botón a la app", () => {
    const store = guestStore();
    renderRoot(store);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("HST sin");
    expect(screen.getByText(/Tus kilos calculados, tu ciclo en el bolsillo/)).toBeTruthy();
    expect(screen.getByText("Gratis para entrenar.")).toBeTruthy();
    const ctas = screen.getAllByRole("link", { name: "Entrar a entrenar" });
    expect(ctas.length).toBeGreaterThan(0);
    for (const cta of ctas) expect(cta.getAttribute("href")).toBe("/login");
    store.ui.dispose();
  });

  test("invita a entrenar gratis antes de hablar del plan Plus", () => {
    const store = guestStore();
    const { container } = renderRoot(store);
    const text = container.textContent ?? "";
    expect(text.indexOf("Gratis para entrenar.")).toBeGreaterThan(-1);
    expect(text.indexOf("Gratis para entrenar.")).toBeLessThan(text.indexOf("Plus guarda tu historia"));
    expect(text).toContain("0 €");
    expect(text).toContain("5,99 €");
    expect(text).toContain("39,99 €/año");
    store.ui.dispose();
  });

  test("tres bloques cortos y comparativa libreta contra app", () => {
    const store = guestStore();
    renderRoot(store);
    expect(screen.getByText("Kilos calculados")).toBeTruthy();
    expect(screen.getByText("Ciclo gamificado")).toBeTruthy();
    expect(screen.getByText("Apple Health")).toBeTruthy();
    expect(screen.getByText("La libreta no calcula. Esto sí.")).toBeTruthy();
    expect(screen.getByText("Recalcular la escalera en cada bloque")).toBeTruthy();
    expect(screen.getByText("Los kilos de hoy, ya calculados")).toBeTruthy();
    store.ui.dispose();
  });

  test("con sesión, la raíz va directa a la misión sin pasar por la landing", async () => {
    const store = guestStore();
    store.auth.setUser(user);
    store.quest.state = state;
    renderRoot(store);
    await waitFor(() => expect(screen.getByTestId("ruta").textContent).toBe("/mision"));
    expect(screen.queryByText("Gratis para entrenar.")).toBeNull();
    expect(await screen.findByText("Misión del día · Bloque 1")).toBeTruthy();
    store.ui.dispose();
  });

  test("SEO y metadatos sociales con el pitch y el plan gratis", () => {
    const html = read("index.html");
    expect(html).toContain("<title>HST Quest — HST sin la libreta</title>");
    expect(html).toContain('name="description"');
    expect(html).toContain("El método HST completo, gratis");
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('property="og:url" content="https://hst-quest.vercel.app/"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain('rel="canonical" href="https://hst-quest.vercel.app/"');
    expect(html).toContain('"@type":"SoftwareApplication"');
  });

  test("sin emoticonos en el diseño, asimétrica, con animación y cursor estándar", () => {
    const landing = read("src/pages/Landing.tsx");
    const styles = read("src/styles.css");
    expect(landing).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(styles).toContain(".landing-hero{display:grid;grid-template-columns:1.12fr .88fr");
    expect(styles).toContain("@keyframes landing-rise");
    expect(styles).toContain("@keyframes landing-float");
    expect(styles).not.toMatch(/\.landing[^{]*\{[^}]*cursor:\s*(none|url)/);
  });
});
