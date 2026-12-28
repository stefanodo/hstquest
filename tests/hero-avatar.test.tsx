// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { AvatarImage, HeroAvatar, resolveAvatarSrc } from "../src/components/HeroAvatar.js";
import { cropRect, initialsOf } from "../src/lib/avatar-crop.js";
import type { User } from "../src/lib/types.js";
import { RootStore } from "../src/stores/RootStore.js";
import { StoresProvider } from "../src/stores/context.js";

/*
 * Tests de la foto del héroe en cliente: precedencia foto propia >
 * foto de Google > iniciales, matemáticas del recorte cuadrado,
 * selector móvil (archivos/fotos/cámara) y quitar la foto propia.
 */

const GOOGLE_PICTURE = "https://lh3.googleusercontent.com/a/foto-de-google";

function user(patch: Partial<User> = {}): User {
  return {
    id: "demo:stefano",
    name: "Stefano Dell Olio",
    email: null,
    picture: null,
    avatarUrl: null,
    provider: "demo",
    ...patch,
  };
}

function renderWithStore(ui: React.ReactNode, u: User) {
  const store = new RootStore();
  store.auth.setUser(u);
  render(<StoresProvider store={store}>{ui}</StoresProvider>);
  return store;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("resolveAvatarSrc: precedencia de la foto", () => {
  test("la foto propia manda sobre la de Google", () => {
    expect(resolveAvatarSrc(user({ avatarUrl: "/api/avatar?v=1", picture: GOOGLE_PICTURE }))).toBe(
      "/api/avatar?v=1"
    );
  });

  test("sin foto propia, por defecto la de Google al conectar la cuenta", () => {
    expect(
      resolveAvatarSrc(user({ provider: "google", picture: GOOGLE_PICTURE, avatarUrl: null }))
    ).toBe(GOOGLE_PICTURE);
  });

  test("demo sin foto: null, placeholder con iniciales", () => {
    expect(resolveAvatarSrc(user())).toBeNull();
    expect(resolveAvatarSrc(null)).toBeNull();
    expect(initialsOf("Stefano Dell Olio")).toBe("SD");
    expect(initialsOf("  ana   maría ")).toBe("AM");
    expect(initialsOf("")).toBe("?");
  });
});

describe("cropRect: recorte cuadrado con zoom y desplazamiento", () => {
  test("apaisada centrada: cuadrado del alto completo", () => {
    expect(cropRect(1200, 800, 1, 0, 0)).toEqual({ x: 200, y: 0, size: 800 });
  });

  test("vertical centrada y zoom 2 acerca el cuadrado", () => {
    expect(cropRect(800, 1200, 1, 0, 0)).toEqual({ x: 0, y: 200, size: 800 });
    expect(cropRect(1200, 800, 2, 0, 0)).toEqual({ x: 400, y: 200, size: 400 });
  });

  test("desplazamiento a los extremos, saturado a [-1, 1]", () => {
    expect(cropRect(1200, 800, 1, -1, 0).x).toBe(0);
    expect(cropRect(1200, 800, 1, 1, 0).x).toBe(400);
    expect(cropRect(1200, 800, 1, 99, 0).x).toBe(400);
    expect(cropRect(800, 1200, 1, 0, -99).y).toBe(0);
  });
});

describe("HeroAvatar: estados según la precedencia", () => {
  test("demo sin foto: iniciales, botón Añadir foto y selector móvil completo", () => {
    renderWithStore(<HeroAvatar name="Stefano Dell Olio" />, user());
    expect(screen.getByRole("img", { name: /iniciales de Stefano/ }).textContent).toBe("SD");
    expect(screen.getByRole("button", { name: "Añadir foto" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Quitar foto" })).toBeNull();
    // En móvil: Archivos, fototeca o cámara. accept image/* y SIN
    // capture, para que iOS/Android ofrezcan las tres opciones.
    const input = screen.getByLabelText("Elegir foto del héroe") as HTMLInputElement;
    expect(input.type).toBe("file");
    expect(input.accept).toBe("image/*");
    expect(input.hasAttribute("capture")).toBe(false);
  });

  test("con Google y sin foto propia: se muestra la foto de Google", () => {
    renderWithStore(
      <HeroAvatar name="Stefano" />,
      user({ provider: "google", picture: GOOGLE_PICTURE })
    );
    const img = screen.getByRole("img", { name: "Foto de Stefano" }) as HTMLImageElement;
    expect(img.src).toBe(GOOGLE_PICTURE);
    expect(screen.getByText(/Foto de tu cuenta de Google/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Quitar foto" })).toBeNull();
  });

  test("con foto propia y Google: manda la propia y quitarla vuelve a Google", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, avatar: null }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    const store = renderWithStore(
      <HeroAvatar name="Stefano" />,
      user({ provider: "google", picture: GOOGLE_PICTURE, avatarUrl: "/api/avatar?v=123" })
    );
    const img = screen.getByRole("img", { name: "Foto de Stefano" }) as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("/api/avatar?v=123");
    expect(screen.getByText(/vuelves a tu foto de Google/)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Quitar foto" }));
    await waitFor(() => expect(store.auth.user?.avatarUrl).toBeNull());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/avatar",
      expect.objectContaining({ method: "DELETE" })
    );
    const after = screen.getByRole("img", { name: "Foto de Stefano" }) as HTMLImageElement;
    expect(after.src).toBe(GOOGLE_PICTURE);
  });

  test("distintivo PLUS sobre la foto solo en modo Plus, nunca gratuito", () => {
    const store = renderWithStore(<AvatarImage name="Stefano" size={44} />, user());
    // Simulación apagada y usuario gratuito: sin distintivo.
    act(() => store.ui.setFreemiumMode("off"));
    expect(screen.queryByRole("img", { name: "HST Quest Plus activo" })).toBeNull();
    act(() => store.ui.setFreemiumMode("free"));
    expect(screen.queryByRole("img", { name: "HST Quest Plus activo" })).toBeNull();
    // Plus simulado activo: distintivo dorado sobre la foto.
    act(() => store.ui.setFreemiumMode("plus"));
    const badge = screen.getByRole("img", { name: "HST Quest Plus activo" });
    expect(badge.textContent).toBe("PLUS");
    expect(badge.className).toContain("plus-badge");
    act(() => store.ui.setFreemiumMode("off"));
  });

  test("AvatarImage de cabecera usa la misma precedencia", () => {
    renderWithStore(<AvatarImage name="Stefano" size={56} />, user({ avatarUrl: "/api/avatar?v=9" }));
    expect(
      (screen.getByRole("img", { name: "Foto de Stefano" }) as HTMLImageElement).getAttribute("src")
    ).toBe("/api/avatar?v=9");
  });
});
