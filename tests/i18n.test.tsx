// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, test } from "vitest";
import { LanguageSelector } from "../src/components/LanguageSelector.js";
import i18n, { LANGUAGE_STORAGE_KEY, resources } from "../src/i18n/index.js";
import { Landing } from "../src/pages/Landing.js";

/*
 * Tests de i18n: paridad de claves es/en, selector manual que
 * fuerza el idioma y persiste, y landing renderizada en inglés.
 * Regla del proyecto: todo cambio crea sus tests en el mismo commit.
 */

function flatKeys(obj: unknown, prefix = ""): string[] {
  if (typeof obj !== "object" || obj === null) return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    flatKeys(v, prefix ? `${prefix}.${k}` : k)
  );
}

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("es");
  localStorage.setItem(LANGUAGE_STORAGE_KEY, "es");
});

describe("i18n", () => {
  test("es y en tienen exactamente las mismas claves en cada namespace", () => {
    for (const ns of ["common", "landing", "app"] as const) {
      expect(flatKeys(resources.en[ns]).sort()).toEqual(flatKeys(resources.es[ns]).sort());
    }
  });

  test("ninguna traducción está vacía", () => {
    for (const lng of ["es", "en"] as const) {
      for (const ns of ["common", "landing", "app"] as const) {
        for (const key of flatKeys(resources[lng][ns])) {
          const value = key
            .split(".")
            .reduce<unknown>(
              (acc, part) => (acc as Record<string, unknown>)?.[part],
              resources[lng][ns]
            );
          expect(typeof value, `${lng}/${ns}/${key}`).toBe("string");
          expect((value as string).trim().length, `${lng}/${ns}/${key}`).toBeGreaterThan(0);
        }
      }
    }
  });

  test("el selector fuerza el idioma y la elección persiste", async () => {
    const user = userEvent.setup();
    render(<LanguageSelector />);
    expect(screen.getByRole("button", { name: "Español" }).getAttribute("aria-pressed")).toBe(
      "true"
    );
    await user.click(screen.getByRole("button", { name: "English" }));
    expect(i18n.language.startsWith("en")).toBe(true);
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    await user.click(screen.getByRole("button", { name: "Español" }));
    expect(i18n.language.startsWith("es")).toBe(true);
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("es");
  });

  test("la landing se renderiza en inglés al forzar el idioma", async () => {
    await i18n.changeLanguage("en");
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );
    expect(document.body.textContent).toMatch(/without\s*the\s*notebook/i);
    expect(document.body.textContent).not.toMatch(/sin la libreta/i);
  });

  test("la landing enlaza al método en el idioma activo", async () => {
    await i18n.changeLanguage("en");
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );
    const links = screen.getAllByRole("link");
    expect(links.some((a) => a.getAttribute("href") === "/en/hst-method")).toBe(true);
  });
});
