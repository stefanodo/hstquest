// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, test } from "vitest";
import i18n, { LANGUAGE_STORAGE_KEY } from "../src/i18n/index.js";
import { NotFound } from "../src/pages/NotFound.js";

/*
 * Tests de la página 404: boceto aprobado por Stefano — el cero
 * son los anillos 15 · 10 · 5 entre los dos cuatros, con el mismo
 * hueco a cada lado del círculo — en español e inglés, con salida
 * a la landing y enlace al método, y selector que traduce la
 * misma página. Regla del proyecto: todo cambio crea sus tests
 * en el mismo commit.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function renderNotFound() {
  return render(
    <MemoryRouter initialEntries={["/no-existe"]}>
      <NotFound />
    </MemoryRouter>
  );
}

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("es");
  localStorage.setItem(LANGUAGE_STORAGE_KEY, "es");
});

describe("Página 404", () => {
  test("en español: titular, salida a la landing y enlace al método", async () => {
    await i18n.changeLanguage("es");
    renderNotFound();
    expect(screen.getByText("404 · Fuera del ciclo")).toBeTruthy();
    expect(screen.getByText("Esta serie")).toBeTruthy();
    expect(screen.getByText("no existe.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Volver a entrenar" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "Ver el método HST" }).getAttribute("href")).toBe(
      "/metodo-hst"
    );
  });

  test("en inglés: titular, salida a /en y enlace al método en inglés", async () => {
    await i18n.changeLanguage("en");
    renderNotFound();
    expect(screen.getByText("404 · Off cycle")).toBeTruthy();
    expect(screen.getByText("This set")).toBeTruthy();
    expect(screen.getByText("doesn't exist.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to training" }).getAttribute("href")).toBe("/en");
    expect(
      screen.getByRole("link", { name: "See the HST method" }).getAttribute("href")
    ).toBe("/en/hst-method");
  });

  test("el selector traduce la misma página sin salir de ella", async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage("es");
    renderNotFound();
    await user.click(screen.getByRole("button", { name: "English" }));
    expect(await screen.findByText("This set")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to training" })).toBeTruthy();
  });

  test("el 4, el círculo y el 4 comparten un único hueco parejo", () => {
    const { container } = renderNotFound();
    const code = container.querySelector(".notfound-code");
    expect(code).toBeTruthy();
    const children = [...(code?.children ?? [])];
    expect(children.map((el) => el.getAttribute("class"))).toEqual([
      "notfound-digit num",
      "notfound-rings",
      "notfound-digit num",
    ]);
    expect(children[0].textContent).toBe("4");
    expect(children[2].textContent).toBe("4");
    /* Un solo gap de flex: el primer 4 queda tan espaciado del
       círculo como el segundo, sin márgenes asimétricos. */
    const css = readFileSync(join(root, "src/styles.css"), "utf8");
    const rule = css.match(/\.notfound-code\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("display:flex");
    expect(rule).toMatch(/gap:clamp\(/);
    expect(css).not.toMatch(/\.notfound-digit\{[^}]*margin/);
    expect(css).not.toMatch(/\.notfound-rings\{[^}]*margin/);
    /* La 404 estática real lleva el mismo 4-círculo-4 e
       hipervínculos ámbar legibles sobre fondo oscuro, sin azul
       por defecto ni subrayado. */
    const page = readFileSync(join(root, "public/404.html"), "utf8");
    expect(page).toContain('class="code"');
    expect(page).toContain("a{text-decoration:none;color:var(--amber)}");
  });
});
