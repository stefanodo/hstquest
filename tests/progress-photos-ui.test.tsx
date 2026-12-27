// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  ProgressPhotoButton,
  ProgressPhotosSection,
} from "../src/components/ProgressPhotos.js";
import type { ProgressPhoto } from "../src/lib/types.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Tests de UI de las fotos de progreso: botón en la celebración
 * (omisible y sustituible), carrusel cronológico, visor al ampliar
 * con anterior/siguiente y borrado, y antes/después honesto.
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

function renderWithStore(ui: React.ReactNode, photos: ProgressPhoto[] = []) {
  const store = new RootStore();
  store.progress.photos = photos;
  store.progress.loaded = true;
  render(<StoresProvider store={store}>{ui}</StoresProvider>);
  return store;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ProgressPhotoButton: foto al final de la sesión", () => {
  test("sin foto previa ofrece tomarla, con selector móvil completo y omisible", () => {
    renderWithStore(<ProgressPhotoButton slot={{ cycle: 1, block: 0, session: 0 }} />);
    expect(screen.getByRole("button", { name: /Tomar foto de progreso/ })).toBeTruthy();
    expect(screen.getByText(/Puedes omitirla/)).toBeTruthy();
    const input = screen.getByLabelText("Elegir foto de progreso") as HTMLInputElement;
    expect(input.type).toBe("file");
    expect(input.accept).toBe("image/*");
    expect(input.hasAttribute("capture")).toBe(false);
  });

  test("con foto en el hueco muestra la miniatura y ofrece sustituirla", () => {
    renderWithStore(<ProgressPhotoButton slot={{ cycle: 1, block: 0, session: 0 }} />, [photo()]);
    expect(screen.getByRole("button", { name: /Sustituir foto de progreso/ })).toBeTruthy();
    expect(screen.getByAltText(/Foto de progreso de la sesión 1/)).toBeTruthy();
  });

  test("archivo que no es imagen: aviso y no se sube nada", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderWithStore(<ProgressPhotoButton slot={{ cycle: 1, block: 0, session: 0 }} />);
    const input = screen.getByLabelText("Elegir foto de progreso") as HTMLInputElement;
    await userEvent.upload(
      input,
      new File(["hola"], "notas.txt", { type: "text/plain" }),
      { applyAccept: false }
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("ProgressPhotosSection: carrusel y visor", () => {
  const photos = [
    photo(),
    photo({
      id: "c1-s17",
      block: 2,
      session: 17,
      url: "/api/progress-photos/c1-s17?v=1",
      createdAt: "2027-02-01T10:00:00.000Z",
    }),
  ];

  test("carrusel en orden con etiquetas de ciclo/sesión/fecha", () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished={false} />, photos);
    expect(screen.getByLabelText(/Carrusel de fotos de progreso/)).toBeTruthy();
    expect(screen.getAllByText(/Ciclo 1 · Bloque 1 · Sesión 1/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Ciclo 1 · Bloque 3 · Sesión 18/).length).toBeGreaterThan(0);
    expect(screen.getByText("2 fotos")).toBeTruthy();
  });

  test("clic amplía en visor con anterior/siguiente y contador", async () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished />, photos);
    const openers = screen.getAllByRole("button", { name: /Ampliar foto de progreso/ });
    await userEvent.click(openers[0]);
    expect(await screen.findByAltText(/Foto de progreso ampliada/)).toBeTruthy();
    expect(screen.getByText("1 / 2")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Anterior" }) as HTMLButtonElement).disabled
    ).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByText("2 / 2")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Siguiente" }) as HTMLButtonElement).disabled
    ).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    await waitFor(() =>
      expect(screen.queryByAltText(/Foto de progreso ampliada/)).toBeNull()
    );
  });

  test("borrar desde el visor llama a la API y quita la foto", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    const store = renderWithStore(
      <ProgressPhotosSection cycle={1} cycleFinished />,
      photos
    );
    await userEvent.click(screen.getAllByRole("button", { name: /Ampliar foto/ })[0]);
    await userEvent.click(await screen.findByRole("button", { name: "Borrar foto" }));
    await waitFor(() => expect(store.progress.photos).toHaveLength(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/progress-photos/c1-s0",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  test("sin fotos: el mismo cuadro con el texto del archivo fotográfico, sin hueco vacío", () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished={false} />, []);
    expect(screen.getByText("Tu archivo fotográfico empieza aquí")).toBeTruthy();
    expect(
      screen.getByText(/Al finalizar tu sesión podrás agregar la foto de fin de sesión/)
    ).toBeTruthy();
    expect(screen.getByText(/mantener un archivo fotográfico de progreso/)).toBeTruthy();
    expect(document.querySelector(".progress-empty-frame")).toBeTruthy();
    expect(screen.queryByLabelText(/Carrusel de fotos de progreso/)).toBeNull();
    expect(screen.getByText(/Al terminar el ciclo 1, aquí verás la primera y la última/)).toBeTruthy();
    expect(screen.getByText("0 fotos")).toBeTruthy();
  });

  test("primera foto fija al inicio y el resto desplazable, visor al tocar ambas", async () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished={false} />, photos);
    const figures = document.querySelectorAll(".progress-carousel .progress-figure");
    expect(figures).toHaveLength(2);
    expect(figures[0].classList.contains("progress-first")).toBe(true);
    expect(figures[1].classList.contains("progress-first")).toBe(false);
    expect(screen.getByText(/Primera · Sesión 1/)).toBeTruthy();
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toMatch(/\.progress-scroll\{[^}]*overflow-x:auto/);
    const openers = screen.getAllByRole("button", { name: /Ampliar foto de progreso/ });
    await userEvent.click(openers[0]);
    expect(await screen.findByAltText(/Foto de progreso ampliada/)).toBeTruthy();
    expect(screen.getByText("1 / 2")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(screen.queryByAltText(/Foto de progreso ampliada/)).toBeNull());
    await userEvent.click(screen.getAllByRole("button", { name: /Ampliar foto de progreso/ })[1]);
    expect(await screen.findByText("2 / 2")).toBeTruthy();
  });

  test("la foto fija vive fuera del carril desplazable, sin área negra sobre el margen", () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished={false} />, photos);
    const carousel = document.querySelector(".progress-carousel")!;
    const first = carousel.querySelector(".progress-first")!;
    const scroll = carousel.querySelector(".progress-scroll")!;
    // Primera fija como hija directa del carrusel, alineada con el
    // margen de la sección; el resto, dentro del carril con scroll.
    expect(first.parentElement).toBe(carousel);
    expect(scroll.contains(first)).toBe(false);
    expect(scroll.querySelectorAll(".progress-figure")).toHaveLength(1);
    const css = readFileSync("src/styles.css", "utf8");
    // Sin sticky ni fondo opaco extendido: eso pintaba el área negra
    // cortada por dentro del cuadro de la sección.
    expect(css).not.toMatch(/\.progress-first\{[^}]*position:sticky/);
    expect(css).not.toContain("-18px 0 0");
  });

  test("con fotos: se ve el carrusel y no el texto del estado vacío", () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished={false} />, photos);
    expect(screen.getByLabelText(/Carrusel de fotos de progreso/)).toBeTruthy();
    expect(screen.queryByText("Tu archivo fotográfico empieza aquí")).toBeNull();
    expect(screen.queryByText(/Al finalizar tu sesión podrás agregar/)).toBeNull();
  });
});

describe("antes y después", () => {
  const photos = [
    photo(),
    photo({
      id: "c1-s17",
      block: 2,
      session: 17,
      url: "/api/progress-photos/c1-s17?v=1",
      createdAt: "2027-02-01T10:00:00.000Z",
    }),
  ];

  test("ciclo finalizado: primera y última lado a lado", () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished />, photos);
    expect(screen.getByText("Primera del ciclo")).toBeTruthy();
    expect(screen.getByText("Última del ciclo")).toBeTruthy();
  });

  test("ciclo en curso: explica que la comparación llega al finalizar", () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished={false} />, photos);
    expect(screen.getByText(/aún no ha terminado/)).toBeTruthy();
    expect(screen.queryByText("Primera del ciclo")).toBeNull();
  });

  test("una sola foto en el ciclo finalizado: sin comparación fingida", () => {
    renderWithStore(<ProgressPhotosSection cycle={1} cycleFinished />, [photo()]);
    expect(screen.getByText("Única foto del ciclo")).toBeTruthy();
    expect(screen.getByText(/no hay antes y después/)).toBeTruthy();
  });
});
