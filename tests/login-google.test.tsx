// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ToastProvider } from "../src/components/Toasts.js";
import type { QuestState } from "../src/lib/types.js";
import { AjustesPage } from "../src/pages/AjustesPage.js";
import { Login } from "../src/pages/Login.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Tests del botón de Google y de la sesión demo heredada.
 *
 * Regresión 27 dic 2026: AuthStore guarda la configuración antes de
 * terminar de cargar la sesión; el efecto del botón solo dependía del
 * Client ID, corría con la pantalla de carga puesta (sin div) y no se
 * repetía: el botón de Google nunca se pintaba y pulsar no hacía nada.
 * Además, con una sesión demo guardada, /login redirige a la app y no
 * se llega al botón: Ajustes debe ofrecer salir y entrar con Google.
 */

const CLIENT_ID = "1234567890-test.apps.googleusercontent.com";

function googleMock() {
  const initialize = vi.fn();
  const renderButton = vi.fn();
  return { initialize, renderButton, api: { accounts: { id: { initialize, renderButton } } } };
}

function renderLogin(store: RootStore) {
  return render(
    <StoresProvider store={store}>
      <ToastProvider>
        <MemoryRouter initialEntries={[{ pathname: "/login", state: { entrar: true } }]}>
          <Login />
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
  delete (window as { google?: unknown }).google;
  document.getElementById("google-gsi-client")?.remove();
});

describe("Botón de Google en /login", () => {
  test("se pinta aunque la configuración llegue antes de terminar la carga de sesión", async () => {
    const store = new RootStore();
    // Orden real de AuthStore.bootstrap(): config primero, loading después.
    store.auth.config = { googleClientId: CLIENT_ID, googleIosClientId: null, emailConfirmation: false };
    store.auth.loading = true;
    renderLogin(store);
    expect(document.getElementById("google-gsi-client")).toBeNull();

    act(() => {
      store.auth.loading = false;
    });
    const script = await waitFor(() => {
      const el = document.getElementById("google-gsi-client") as HTMLScriptElement | null;
      expect(el).not.toBeNull();
      return el!;
    });
    expect(script.src).toBe("https://accounts.google.com/gsi/client");

    const g = googleMock();
    (window as { google?: unknown }).google = g.api;
    act(() => {
      script.dispatchEvent(new Event("load"));
    });
    expect(g.initialize).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: CLIENT_ID,
        // Escritorio: selector FedCM del navegador en vez de depender
        // solo del popup; ITP para Safari/Firefox; sin auto-selección.
        ux_mode: "popup",
        use_fedcm_for_button: true,
        itp_support: true,
        auto_select: false,
      })
    );
    expect(g.renderButton).toHaveBeenCalledTimes(1);
    expect(g.renderButton.mock.calls[0][1]).toMatchObject({ text: "continue_with", locale: "es" });
    store.ui.dispose();
  });

  test("con GIS ya cargado pinta el botón sin añadir otro script", async () => {
    const g = googleMock();
    (window as { google?: unknown }).google = g.api;
    const store = new RootStore();
    store.auth.config = { googleClientId: CLIENT_ID, googleIosClientId: null, emailConfirmation: false };
    store.auth.loading = false;
    renderLogin(store);
    await waitFor(() => expect(g.renderButton).toHaveBeenCalledTimes(1));
    expect(document.getElementById("google-gsi-client")).toBeNull();
    store.ui.dispose();
  });

  test("si Google no puede abrir el selector, avisa en vez de silencio", async () => {
    const g = googleMock();
    (window as { google?: unknown }).google = g.api;
    const store = new RootStore();
    store.auth.config = { googleClientId: CLIENT_ID, googleIosClientId: null, emailConfirmation: false };
    store.auth.loading = false;
    renderLogin(store);
    await waitFor(() => expect(g.initialize).toHaveBeenCalledTimes(1));
    const cfg = g.initialize.mock.calls[0][0] as {
      error_callback?: (err: { type?: string }) => void;
    };
    expect(typeof cfg.error_callback).toBe("function");
    act(() => cfg.error_callback!({ type: "popup_failed_to_open" }));
    expect(
      await screen.findByText(/Google no pudo abrir el selector de cuenta/)
    ).toBeTruthy();
    store.ui.dispose();
  });
});

/*
 * Regresión 29 dic 2026: en develop se probó un modo redirect para
 * iOS y Stefano ordenó revertirlo entero («antes funcionaba a
 * ratos»). El botón va en popup en todos los navegadores, también en
 * iOS/Safari y Chrome iOS: sin detección de navegador, sin login_uri
 * y con callback, como en la v1.8.2.
 */
describe("Botón de Google en iOS: popup, como en el resto", () => {
  const IOS_UAS: [string, string][] = [
    [
      "Safari en iPhone",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
    ],
    [
      "Chrome en iPhone",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1",
    ],
  ];

  for (const [name, ua] of IOS_UAS) {
    test(`en ${name} inicializa popup con callback y sin login_uri`, async () => {
      const original = Object.getOwnPropertyDescriptor(window.navigator, "userAgent");
      Object.defineProperty(window.navigator, "userAgent", {
        value: ua,
        configurable: true,
      });
      try {
        const g = googleMock();
        (window as { google?: unknown }).google = g.api;
        const store = new RootStore();
        store.auth.config = { googleClientId: CLIENT_ID, googleIosClientId: null, emailConfirmation: false };
        store.auth.loading = false;
        renderLogin(store);
        await waitFor(() => expect(g.initialize).toHaveBeenCalledTimes(1));
        const cfg = g.initialize.mock.calls[0][0] as Record<string, unknown>;
        expect(cfg.ux_mode).toBe("popup");
        expect(cfg.login_uri).toBeUndefined();
        expect(typeof cfg.callback).toBe("function");
        store.ui.dispose();
      } finally {
        if (original) Object.defineProperty(window.navigator, "userAgent", original);
      }
    });
  }
});

const questState: QuestState = {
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

describe("Sesión demo heredada con Google ya activo", () => {
  test("Ajustes ofrece salir y entrar con Google, y lleva a /login", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    }) as Response);
    vi.stubGlobal("fetch", fetchMock);

    const store = new RootStore();
    store.auth.config = { googleClientId: CLIENT_ID, googleIosClientId: null, emailConfirmation: false };
    store.auth.loading = false;
    store.auth.setUser({ id: "demo:stefano", name: "Stefano", provider: "demo" });
    store.quest.state = questState;

    render(
      <StoresProvider store={store}>
        <ToastProvider>
          <MemoryRouter initialEntries={["/ajustes"]}>
            <LocationProbe />
            <Routes>
              <Route path="/ajustes" element={<AjustesPage />} />
              <Route path="/login" element={<p>Acceso</p>} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </StoresProvider>
    );

    const button = await screen.findByRole("button", { name: "Salir y entrar con Google" });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByTestId("ruta").textContent).toBe("/login"));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({ method: "POST" })
    );
    expect(store.auth.user).toBeNull();
    store.ui.dispose();
  });

  test("sin Google configurado no aparece el aviso", async () => {
    const store = new RootStore();
    store.auth.config = { googleClientId: null, googleIosClientId: null, emailConfirmation: false };
    store.auth.loading = false;
    store.auth.setUser({ id: "demo:stefano", name: "Stefano", provider: "demo" });
    store.quest.state = questState;

    render(
      <StoresProvider store={store}>
        <ToastProvider>
          <MemoryRouter initialEntries={["/ajustes"]}>
            <AjustesPage />
          </MemoryRouter>
        </ToastProvider>
      </StoresProvider>
    );

    expect(await screen.findByText("Cuenta demo (sin Google)")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Salir y entrar con Google" })).toBeNull();
    store.ui.dispose();
  });
});

describe("Ajustes: espaciado de tarjetas", () => {
  test("la tarjeta de Idioma no toca la de arriba (ejercicios)", async () => {
    // Captura de Stefano (28 dic 2026): la tarjeta de Idioma pegada
    // a la de arriba, sin separación. DraftForm termina en los chips
    // de ejercicios sin margen inferior y .card no lleva margen
    // superior: la tarjeta de Idioma lo pone explícito (16 px, el
    // ritmo entre tarjetas).
    const store = new RootStore();
    store.auth.config = { googleClientId: null, googleIosClientId: null, emailConfirmation: false };
    store.auth.loading = false;
    store.auth.setUser({ id: "demo:stefano", name: "Stefano", provider: "demo" });
    store.quest.state = questState;

    render(
      <StoresProvider store={store}>
        <ToastProvider>
          <MemoryRouter initialEntries={["/ajustes"]}>
            <AjustesPage />
          </MemoryRouter>
        </ToastProvider>
      </StoresProvider>
    );

    const heading = await screen.findByRole("heading", { name: "Idioma" });
    const card = heading.closest("section");
    expect(card).not.toBeNull();
    expect((card as HTMLElement).style.marginTop).toBe("16px");
    store.ui.dispose();
  });
});
