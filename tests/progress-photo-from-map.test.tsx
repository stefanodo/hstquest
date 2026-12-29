// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useRoutes } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ToastProvider } from "../src/components/Toasts.js";
import type { ProgressPhoto, QuestState } from "../src/lib/types.js";
import { routes } from "../src/routes/routes.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Feature: foto de progreso desde el detalle de sesión del Mapa.
 *
 * Problema de UX que corrige: si la foto se borra desde Héroe, no
 * había manera de volver a tener una foto de esa sesión pasada. Ahora
 * el detalle de una sesión ya completada ofrece añadirla (o
 * sustituirla si existe) con el mismo flujo securizado; en sesiones
 * no completadas la opción no aparece.
 */

function photo(patch: Partial<ProgressPhoto> = {}): ProgressPhoto {
  return {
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
    ...patch,
  };
}

function questState(completed: QuestState["progress"]["completed"]): QuestState {
  return {
    profile: { name: "Stefano", variant: "full", negatives: false, decond: 12, cycle: 1 },
    exercises: [{ id: "sq", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90 }],
    progress: { current: 1, completed, checks: {} },
    xp: 100,
    weightLogs: [],
    phase: "training",
    regenStart: null,
    theme: "auto",
    createdAt: "2026-12-27T00:00:00.000Z",
  };
}

const done = { "0": { date: "2026-12-27T10:00:00.000Z", xp: 100 } };

function TestApp() {
  return useRoutes(routes);
}

function renderApp(
  path: string,
  completed: QuestState["progress"]["completed"],
  photos: ProgressPhoto[] = []
) {
  const store = new RootStore();
  store.auth.config = { googleClientId: null, googleIosClientId: null, emailConfirmation: false };
  store.auth.loading = false;
  store.auth.setUser({ id: "demo:stefano", name: "Stefano", provider: "demo" });
  store.quest.state = questState(completed);
  store.progress.photos = photos;
  store.progress.loaded = true;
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

async function openFirstSession() {
  const buttons = await screen.findAllByRole("button", { name: /Sesión 1 de 6/ });
  await userEvent.click(buttons[0]);
  expect(await screen.findByRole("dialog")).toBeTruthy();
}

/** Compresión en cliente simulada: imagen y canvas de jsdom no bastan. */
function stubCompression() {
  vi.stubGlobal(
    "Image",
    class {
      naturalWidth = 900;
      naturalHeight = 1200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
  );
  URL.createObjectURL = vi.fn(() => "blob:foto");
  URL.revokeObjectURL = vi.fn();
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => ({ drawImage: vi.fn() }) as unknown as CanvasRenderingContext2D
  ) as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback, type?: string) {
    cb(new Blob(["webp"], { type: type ?? "image/webp" }));
  };
}

/** API simulada: POST devuelve la foto del hueco; DELETE confirma. */
function stubApi(uploaded: ProgressPhoto) {
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () =>
      init?.method === "DELETE" ? { ok: true } : { photo: uploaded },
  }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function uploadFromSheet() {
  const input = await screen.findByLabelText("Elegir foto de progreso") as HTMLInputElement;
  expect(input.accept).toBe("image/*");
  expect(input.hasAttribute("capture")).toBe(false);
  await userEvent.upload(
    input,
    new File(["jpeg"], "cuerpo.jpg", { type: "image/jpeg" })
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
  stubCompression();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Foto de progreso desde el detalle de sesión del Mapa", () => {
  test("sesión completada sin foto: ofrece añadirla y la sube a su hueco", async () => {
    const fetchMock = stubApi(photo());
    const store = renderApp("/mapa", done);
    await openFirstSession();

    expect(await screen.findByText(/no tiene foto de progreso/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Tomar foto de progreso/ })).toBeTruthy();

    await uploadFromSheet();
    await waitFor(() => expect(store.progress.photos).toHaveLength(1));
    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(path).toBe("/api/progress-photos");
    expect(init.method).toBe("POST");
    const form = init.body as FormData;
    expect(form.get("cycle")).toBe("1");
    expect(form.get("block")).toBe("0");
    expect(form.get("session")).toBe("0");
    // Tras subirla, el mismo detalle ofrece sustituirla.
    expect(
      await screen.findByRole("button", { name: /Sustituir foto de progreso/ })
    ).toBeTruthy();
    store.ui.dispose();
  });

  test("sesión no completada: la opción no aparece", async () => {
    stubApi(photo());
    const store = renderApp("/mapa", {});
    await openFirstSession();

    expect(screen.queryByRole("button", { name: /foto de progreso/ })).toBeNull();
    expect(screen.queryByLabelText("Elegir foto de progreso")).toBeNull();
    store.ui.dispose();
  });

  test("sesión completada con foto: miniatura y sustitución en el mismo hueco", async () => {
    const fetchMock = stubApi(photo({ url: "/api/progress-photos/c1-s0?v=2" }));
    const store = renderApp("/mapa", done, [photo()]);
    await openFirstSession();

    expect(await screen.findByAltText(/Foto de progreso de la sesión 1/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Sustituir foto de progreso/ })).toBeTruthy();

    await uploadFromSheet();
    await waitFor(() =>
      expect(store.progress.photos[0]?.url).toBe("/api/progress-photos/c1-s0?v=2")
    );
    expect(store.progress.photos).toHaveLength(1);
    // Una sola subida a su hueco; otros fetch de la app no cuentan.
    const uploads = fetchMock.mock.calls.filter(
      ([path, init]) =>
        path === "/api/progress-photos" && init?.method === "POST"
    );
    expect(uploads).toHaveLength(1);
    store.ui.dispose();
  });

  test("tras borrarla en Héroe, puede volver a añadirse desde el Mapa", async () => {
    const fetchMock = stubApi(photo());
    const store = renderApp("/heroe", done, [photo()]);

    // Borrado desde el visor de Héroe, como en el problema de UX.
    await userEvent.click(
      (await screen.findAllByRole("button", { name: /Ampliar foto/ }))[0]
    );
    await userEvent.click(await screen.findByRole("button", { name: "Borrar foto" }));
    await waitFor(() => expect(store.progress.photos).toHaveLength(0));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/progress-photos/c1-s0",
      expect.objectContaining({ method: "DELETE" })
    );

    // Recuperación: Mapa → detalle de la sesión completada → foto nueva.
    await userEvent.click(screen.getByRole("link", { name: /Mapa/ }));
    await openFirstSession();
    expect(
      await screen.findByRole("button", { name: /Tomar foto de progreso/ })
    ).toBeTruthy();

    await uploadFromSheet();
    await waitFor(() => expect(store.progress.photos).toHaveLength(1));
    expect(store.progress.photoFor(1, 0)?.id).toBe("c1-s0");
    store.ui.dispose();
  });
});
